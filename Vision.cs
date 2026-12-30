using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.ML.OnnxRuntime;
using Microsoft.ML.OnnxRuntime.Tensors;

internal static class ArtVision {
    static readonly string root=Path.Combine(Program.BaseDir,"Vision");
    static readonly SemaphoreSlim gate=new SemaphoreSlim(1,1);
    static InferenceSession pictures,words;
    static readonly Dictionary<string,int> ranks=new Dictionary<string,int>(StringComparer.Ordinal);
    static readonly Dictionary<string,int> vocab=new Dictionary<string,int>(StringComparer.Ordinal);
    static readonly char[] bytes=new char[256];
    static void Tokenizer(){
        if(ranks.Count>0)return;
        var all=File.ReadAllLines(Path.Combine(root,"merges.txt"),Encoding.UTF8);
        if(all.Length!=48894)throw new Exception("词表不完整");
        int n=0;
        for(int j=0;j<256;j++){
            if((j>=33&&j<=126)||(j>=161&&j<=172)||j>=174){bytes[j]=(char)j;vocab[bytes[j].ToString()]=n++;}
        }
        int extra=0;
        for(int j=0;j<256;j++)if(bytes[j]==0){bytes[j]=(char)(256+extra++);vocab[bytes[j].ToString()]=n++;}
        foreach(var c in bytes)vocab[c+"</w>"]=256+vocab[c.ToString()];
        for(int j=0;j<all.Length;j++){ranks[all[j]]=j;vocab[all[j].Replace(" ","")]=512+j;}
    }
    static long[] Tokens(string prompt){
        Tokenizer();
        var ids=new List<long>{49406};
        foreach(Match match in Regex.Matches(prompt.Normalize().ToLowerInvariant(),@"'s|'t|'re|'ve|'m|'ll|'d|\p{L}+|\p{N}|[^\s\p{L}\p{N}]+")){
            var pieces=Encoding.UTF8.GetBytes(match.Value).Select(v=>bytes[v].ToString()).ToList();
            pieces[pieces.Count-1]+="</w>";
            while(pieces.Count>1){
                int best=Int32.MaxValue,loc=-1;
                for(int i=1;i<pieces.Count;i++){
                    int cost;
                    if(ranks.TryGetValue(pieces[i-1]+" "+pieces[i],out cost)&&cost<best){best=cost;loc=i-1;}
                }
                if(loc<0)break;
                string a=pieces[loc],b=pieces[loc+1];
                for(int i=loc;i<pieces.Count-1;i++)if(pieces[i]==a&&pieces[i+1]==b){pieces[i]=a+b;pieces.RemoveAt(i+1);}
            }
            foreach(var part in pieces)if(ids.Count<76)ids.Add(vocab[part]);
            if(ids.Count>=76)break;
        }
        ids.Add(49407);return ids.ToArray();
    }
    static InferenceSession Session(string file){
        using(var opt=new SessionOptions()){
            opt.InterOpNumThreads=1;
            opt.IntraOpNumThreads=Math.Min(4,Math.Max(1,Environment.ProcessorCount/2));
            opt.GraphOptimizationLevel=GraphOptimizationLevel.ORT_ENABLE_ALL;
            return new InferenceSession(Path.Combine(root,file),opt);
        }
    }
    static NamedOnnxValue Value<T>(string name,T[] data,int[] sizes){
        var tensor=new DenseTensor<T>(sizes);
        for(int i=0;i<data.Length;i++)tensor.SetValue(i,data[i]);
        return NamedOnnxValue.CreateFromTensor<T>(name,tensor);
    }
    static string Run(bool photo,string value){
        var inputs=new List<NamedOnnxValue>();
        InferenceSession model;
        if(photo){
            byte[] raw=Convert.FromBase64String(value);
            const int area=224*224;
            if(raw.Length!=area*3)throw new ArgumentException();
            var pixels=new float[raw.Length];
            float[] mean={.48145466f,.4578275f,.40821073f},std={.26862954f,.26130258f,.27577711f};
            for(int p=0;p<area;p++)for(int k=0;k<3;k++)pixels[k*area+p]=(raw[p*3+k]/255f-mean[k])/std[k];
            inputs.Add(Value("pixel_values",pixels,new[]{1,3,224,224}));
            model=pictures??(pictures=Session("picture.onnx"));
        }else{
            model=words??(words=Session("words.onnx"));
            long[] ids=Tokens(value);
            int[] shape={1,ids.Length};
            inputs.Add(Value("input_ids",ids,shape));
            if(model.InputMetadata.ContainsKey("attention_mask"))inputs.Add(Value("attention_mask",Enumerable.Repeat(1L,ids.Length).ToArray(),shape));
        }
        using(var output=model.Run(inputs)){
            var v=output.First(o=>o.Name==(photo?"image_embeds":"text_embeds")).AsTensor<float>().ToArray();
            if(v.Length!=512)throw new InvalidDataException();
            double length=Math.Sqrt(v.Sum(x=>(double)x*x));
            if(!(length>1e-9))throw new InvalidDataException();
            var buffer=new byte[1024];
            for(int j=0;j<512;j++){
                short q=(short)Math.Round(v[j]*32767.0/length);
                buffer[j*2]=(byte)q;buffer[j*2+1]=(byte)(q>>8);
            }
            return Convert.ToBase64String(buffer);
        }
    }
    public static async Task<string> Embed(bool photo,string input,CancellationToken ct){
        if(String.IsNullOrWhiteSpace(input)||input.Length>(photo?201000:400))throw new ArgumentException("图片或文字格式有误");
        await gate.WaitAsync(ct);
        try{
            return await Task.Run(()=>Run(photo,input),ct);
        }catch(Exception e){
            if(Program.Test)Program.Record(e.ToString());
            throw new Exception("本机识图模型不可用，请完整解压绘迷咖及 Vision 文件夹");
        }finally{gate.Release();}
    }
}
