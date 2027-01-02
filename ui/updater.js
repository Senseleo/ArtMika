(function(){
    "use strict";
    const toggle=document.getElementById("autoUpdateToggle"), check=document.getElementById("autoUpdateCheck"), text=document.getElementById("autoUpdateStatus");
    if(!toggle||!check||!text||typeof Desktop==="undefined"||!Desktop.available)return;
    let working=false;
    function show(s){
        toggle.checked=!!s.enabled;toggle.disabled=!s.supported;
        check.disabled=!s.supported||!s.enabled||!!s.busy||!!s.pending;
        text.textContent="v"+s.current+" · "+s.status+(s.busy&&s.percent?" ("+s.percent+"%)":"")+(s.lastResult&&s.lastResult!==s.status?" | "+s.lastResult:"");
    }
    async function call(op,data){
        if(working)return;working=true;
        try{show(await Desktop.call(op,data||{}));}catch(e){text.textContent="更新状态不可用："+String(e.message||e);}finally{working=false;}
    }
    toggle.addEventListener("change",()=>call("updateToggle",{enabled:toggle.checked}));
    check.addEventListener("click",()=>call("updateCheck"));
    call("updateStatus");
    setInterval(()=>call("updateStatus"),3000);
})();
