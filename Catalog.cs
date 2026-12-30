using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

internal sealed class Catalog
{
    const int PictureLimit = 36 * 1024 * 1024;
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
    static readonly Regex PictureName = new Regex(
        @"\A[0-9a-f]{64}\.(?:jpe?g|webp|png|gif|bmp|avif)\z", RegexOptions.CultureInvariant);
    readonly object gate = new object();
    readonly string root, pictures;
    bool committed;

    public Catalog(string directory)
    {
        if (String.IsNullOrWhiteSpace(directory)) throw new ArgumentException("缺少本地图库目录");
        var dir = new DirectoryInfo(Path.GetFullPath(directory));
        if (dir.Parent == null || dir.FullName.StartsWith(@"\\", StringComparison.Ordinal))
            throw new ArgumentException("请使用本机的独立图库目录");
        root = dir.FullName;
        pictures = Path.Combine(root, "pictures");
        Directory.CreateDirectory(root);
        CheckDirectory(root);
        Directory.CreateDirectory(pictures);
        CheckDirectory(pictures);
    }

    internal static void CheckDirectory(string path)
    {
        var attr = File.GetAttributes(path);
        if ((attr & (FileAttributes.ReparsePoint | FileAttributes.Directory)) != FileAttributes.Directory)
            throw new IOException("图库目录不可用，不能使用目录链接");
    }

    internal static bool RegularFile(string path)
    {
        try {
            var attr = File.GetAttributes(path);
            if ((attr & (FileAttributes.ReparsePoint | FileAttributes.Directory)) != 0)
                throw new IOException("不允许访问链接或目录");
            return true;
        } catch (FileNotFoundException) { return false; }
    }

    string Metadata(string key)
    {
        if (key != "prefs" && key != "works") throw new ArgumentException("未知的图库数据项");
        CheckDirectory(root);
        return Path.Combine(root, key + ".json");
    }

    static void Validate(string key, string json)
    {
        if (!String.IsNullOrWhiteSpace(json)) {
            var parser = new JavaScriptSerializer { MaxJsonLength = Int32.MaxValue };
            try {
                object data = parser.DeserializeObject(json);
                if (key == "prefs" ? data is IDictionary<string, object> : data is object[]) return;
            } catch (ArgumentException) { }
            catch (InvalidOperationException) { }
        }
        throw new InvalidDataException("图库数据格式错误，未覆盖原文件");
    }

    public string Load(string key)
    {
        lock (gate) {
            string path = Metadata(key);
            bool damaged = false;
            foreach (string file in new[] { path, path + ".bak" }) {
                if (!RegularFile(file)) continue;
                try {
                    string text = File.ReadAllText(file, Utf8);
                    Validate(key, text);
                    return text;
                } catch (InvalidDataException) { damaged = true; }
                catch (DecoderFallbackException) { damaged = true; }
            }
            if (damaged) throw new InvalidDataException("本地图库记录损坏，原文件已保留");
            return key == "prefs" ? "{}" : "[]";
        }
    }

    // Place the temporary file on the same volume. A failed write never
    // truncates the current file, and only our own temporary file is removed.
    internal static void Write(string path, byte[] bytes, bool backup)
    {
        string temp = Path.Combine(Path.GetDirectoryName(path), Guid.NewGuid().ToString("N") + ".tmp");
        bool created = false;
        try {
            using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None)) {
                created = true;
                output.Write(bytes, 0, bytes.Length);
                output.Flush(true);
            }
            if (RegularFile(path)) {
                string previous = backup ? path + ".bak" : null;
                if (backup) RegularFile(previous);
                File.Replace(temp, path, previous);
            } else File.Move(temp, path);
            created = false;
        } finally {
            if (created) File.Delete(temp);
        }
    }

    public void Save(string key, string json)
    {
        lock (gate) {
            if (key == "works") committed = false;
            string path = Metadata(key);
            Validate(key, json);
            Write(path, Utf8.GetBytes(json), true);
            if (key == "works") committed = true;
        }
    }

    internal static bool ValidName(string file)
    {
        return file != null && file.Length <= 69 && PictureName.IsMatch(file);
    }

    string PicturePath(string file)
    {
        if (!ValidName(file)) throw new ArgumentException("无效的图片缓存文件名");
        CheckDirectory(root);
        CheckDirectory(pictures);
        return Path.Combine(pictures, file);
    }

    public bool HasPicture(string file)
    {
        lock (gate) {
            if (!ValidName(file)) return false;
            string path = PicturePath(file);
            if (!RegularFile(path)) return false;
            long size = new FileInfo(path).Length;
            return size > 0 && size <= PictureLimit;
        }
    }

    public void PutPicture(string file, string base64)
    {
        lock (gate) {
            committed = false;
            string path = PicturePath(file);
            if (String.IsNullOrEmpty(base64) || base64.Length > ((PictureLimit + 2) / 3) * 4)
                throw new InvalidDataException("图片内容为空或超过 36 MB");
            byte[] bytes;
            try { bytes = Convert.FromBase64String(base64); }
            catch (FormatException) { throw new InvalidDataException("图片编码无效"); }
            if (bytes.Length == 0 || bytes.Length > PictureLimit)
                throw new InvalidDataException("图片内容为空或超过 36 MB");
            Write(path, bytes, false);
        }
    }

    // Validate the length on the open handle, not a second lookup of its path.
    internal static Stream OpenPicture(string path)
    {
        if (!RegularFile(path)) return null;
        var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
        try {
            long size = stream.Length;
            if (size > 0 && size <= PictureLimit) return stream;
        } catch { stream.Dispose(); throw; }
        stream.Dispose();
        return null;
    }

    public Stream Picture(string file)
    {
        lock (gate) {
            return ValidName(file) ? OpenPicture(PicturePath(file)) : null;
        }
    }

    public void Prune(string[] keep)
    {
        lock (gate) {
            if (!committed || keep == null) return;
            var live = new HashSet<string>(StringComparer.Ordinal);
            foreach (string name in keep) {
                if (!ValidName(name)) return;
                live.Add(name);
            }
            if (!RegularFile(Metadata("works"))) return;
            CheckDirectory(pictures);
            committed = false;
            foreach (string path in Directory.GetFiles(pictures, "*", SearchOption.TopDirectoryOnly)) {
                string name = Path.GetFileName(path);
                if (!ValidName(name) || live.Contains(name)) continue;
                try {
                    string candidate = PicturePath(name);
                    if (RegularFile(candidate)) File.Delete(candidate);
                } catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
    }
}
