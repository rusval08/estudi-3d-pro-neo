"""Independent, official Creality Print CLI integration, restricted to K2 SE."""
import os, re, json, math, struct, tempfile, subprocess, zipfile, time, threading, secrets, signal, shutil, io
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qsl

ORIGIN = "https://printlab-pro-3d.onrender.com"
PROFILE = "Creality Print v7.3.0 / K2 SE 0.4 nozzle"
MATERIALS = {"PLA", "PETG", "PLA_SOLID", "PETG_SOLID"}
LIMIT = 30000084
OUTPUT = 30*1024*1024
PRESETS = Path(__file__).parent / "presets"
EXECUTABLE = "/opt/creality/squashfs-root/AppRun"
SLOT = threading.BoundedSemaphore(1)
JOBS = {}
LOCK = threading.Lock()
READY = False
STATE = "Preparant el motor oficial Creality Print"
TESTED = set()

def check_stl(data):
    if len(data) < 84 or len(data)>LIMIT:
        raise ValueError("Mida STL incorrecta.")
    n=struct.unpack_from("<I",data,80)[0]
    if n < 4 or n>600000 or len(data)!=84+n*50:
        raise ValueError("Cal un STL binari complet de fins a 600.000 triangles.")
    lo=[math.inf]*3; hi=[-math.inf]*3
    for i in range(n):
        values=struct.unpack_from("<12f",data,84+50*i)
        for k,v in enumerate(values[3:]):
            if not math.isfinite(v) or abs(v)>100000:
                raise ValueError("Coordenades STL no vàlides.")
            axis=k%3; lo[axis]=min(lo[axis],v); hi[axis]=max(hi[axis],v)
    if any(not (0.00001 < hi[i]-lo[i] <= [220,215,245][i]+0.0001) for i in range(3)):
        raise ValueError("La peça no cap en el volum de la K2 SE o no té volum.")
    return n

def make_cube():
    a=(-5,-5,0); b=(5,-5,0); c=(5,5,0); d=(-5,5,0)
    e=(-5,-5,10); f=(5,-5,10); g=(5,5,10); h=(-5,5,10)
    faces=[]
    for p,q,r,s in [(a,d,c,b),(e,f,g,h),(a,b,f,e),(b,c,g,f),(c,d,h,g),(d,a,e,h)]:
        faces.extend([(p,q,r),(p,r,s)])
    return bytes(80)+struct.pack("<I",len(faces))+b"".join(struct.pack("<12fH",0,0,0,*p,*q,*r,0) for p,q,r in faces)

def verify_gcode(data):
    if not 1000 <= len(data)<=OUTPUT: raise ValueError("G-code buit o massa gran.")
    if not re.search(rb"Creality K2 SE",data,re.I) or b"\0" in data: raise ValueError("Perfil K2 SE no identificat.")
    start=end=0; extrusion=0
    for raw in io.BytesIO(data):
        line=raw.decode("utf-8","strict").split(";",1)[0].strip()
        if not line: continue
        if re.match(r"^(START_PRINT|END_PRINT|[GMT]\d+)\b",line,re.I) and re.search(r"[\[\]{}]",line): raise ValueError("Variables sense resoldre.")
        if re.match(r"^START_PRINT\b",line):
            start+=1
            if end: raise ValueError("Seqüència inicial incorrecta.")
        if re.match(r"^END_PRINT\b",line): end+=1
        if re.match(r"^G[0123]\b",line) and re.search(r"\bE[-+]?\d",line) and start and not end: extrusion+=1
        if re.match(r"^(G20|M302|M143|M303|M500|M501|M502|M999|M112)\b",line): raise ValueError("Ordre no compatible amb el perfil revisat.")
    if start!=1 or end!=1 or not extrusion: raise ValueError("Seqüència de laminació incompleta.")
    return data

def extract_output(folder):
    plain=[p for p in folder.rglob("*.gcode") if p.is_file()]
    if len(plain)==1:
        if plain[0].stat().st_size>OUTPUT: raise ValueError("G-code massa gran.")
        return verify_gcode(plain[0].read_bytes())
    archives=list(folder.rglob("*.gcode.3mf"))
    if not archives: archives=list(folder.rglob("*.3mf"))
    if len(archives)==1:
        with zipfile.ZipFile(archives[0]) as z:
            codes=[i for i in z.infolist() if i.filename.lower().endswith(".gcode") and not i.is_dir()]
            if len(codes)==1 and codes[0].file_size<=OUTPUT:
                return verify_gcode(z.read(codes[0]))
    raise ValueError("El motor no ha retornat un G-code únic.")

def slice_stl(data, material, support):
    check_stl(data)
    if material not in MATERIALS or support not in (False,True): raise ValueError("Perfil de material no disponible.")
    with tempfile.TemporaryDirectory(prefix="printlab-") as tmp:
        work=Path(tmp); model=work/"part.stl"; model.write_bytes(data)
        out=work/"output";out.mkdir()
        machine=PRESETS/"printer.json"; filament=PRESETS/(material.split("_")[0]+".json")
        profile=json.loads((PRESETS/"process.json").read_text())
        profile["enable_support"]="1" if support else "0"
        if material.endswith("_SOLID"): profile["sparse_infill_density"]="100%"
        process=work/"process.json";process.write_text(json.dumps(profile))
        cmd=["xvfb-run","-a",EXECUTABLE,"--cli","--slice","0","--need-gcode-file","--outputdir",str(out),"--load-settings",str(machine)+";"+str(process),"--load-filaments",str(filament),str(model)]
        log=work/"cli.log"
        # The free host has a fractional CPU and 512 MiB RAM. Keep the
        # native slicer on one available core to reduce parallel allocations.
        taskset=shutil.which("taskset")
        if taskset and hasattr(os,"sched_getaffinity"):
            cmd=[taskset,"-c",str(min(os.sched_getaffinity(0)))]+cmd
        env={**os.environ,"MALLOC_ARENA_MAX":"2","OMP_NUM_THREADS":"1","OPENBLAS_NUM_THREADS":"1"}
        started=time.monotonic()
        with log.open("wb") as stream:
            proc=subprocess.Popen(cmd,stdout=stream,stderr=subprocess.STDOUT,cwd=work,env=env,start_new_session=True)
            try:
                status=proc.wait(timeout=1200)
            except subprocess.TimeoutExpired:
                try: os.killpg(proc.pid,signal.SIGKILL)
                except ProcessLookupError: pass
                proc.wait()
                raise
        print("Creality CLI exit:",status,"elapsed seconds:",round(time.monotonic()-started),flush=True)

        try: return extract_output(out)
        except Exception as e:
            # Print only a bounded diagnostic for synthetic tests. Never log uploaded models or toolpaths.
            if data==make_cube():
                print("Creality selftest CLI:",log.read_bytes()[-9000:].decode("utf-8","replace"),flush=True)
            raise ValueError("El motor Creality no ha generat un G-code verificable (codi "+str(status)+"): "+str(e)) from e

def selftest():
    global READY,STATE
    cube=make_cube()
    try:
        # A real CLI run is required for every published profile. No physical print.
        for material in sorted(MATERIALS):
            STATE="Provant "+material+" amb un cub digital de 10 mm"
            with SLOT: g=slice_stl(cube,material,False)
            TESTED.add(material); print("Selftest",material,len(g),flush=True)
        READY=True;STATE="Proves digitals de laminació superades"
    except Exception as e:
        STATE="Motor no disponible: "+str(e)[:230];print(STATE,flush=True)

def prune():
    now=time.time()
    for token, j in list(JOBS.items()):
        if j["state"] in {"ready","error"} and now-j["updated"]>3600: del JOBS[token]
    completed=sorted((j["updated"],token) for token,j in JOBS.items() if j["state"] in {"ready","error"})
    while len(completed)>3:
        _,token=completed.pop(0);JOBS.pop(token,None)

def job_run(token,data,material,support):
    with SLOT:
        with LOCK:
            JOBS[token]["state"]="slicing"
            JOBS[token]["startedAt"]=time.time()
        try:
            g=slice_stl(data,material,support)
            import hashlib
            with LOCK: JOBS[token].update(state="ready",raw=g,size=len(g),sha256=hashlib.sha256(g).hexdigest(),updated=time.time())
            print("Slicing completed:", len(g), "bytes", flush=True)
        except Exception as e:
            message = "El motor ha superat els 20 minuts de laminació." if isinstance(e, subprocess.TimeoutExpired) else str(e)[:250]
            print("Slicing failed:", type(e).__name__, flush=True)
            with LOCK: JOBS[token].update(state="error",error=message,updated=time.time())

def config(path):
    parts=urlsplit(path); pairs=parse_qsl(parts.query,max_num_fields=2);q=dict(pairs)
    if parts.scheme or parts.netloc or parts.fragment or len(pairs)!=2 or set(q)!={"material","support"} or q["material"] not in MATERIALS or q["support"] not in {"0","1"}:
        raise ValueError("Configuració no vàlida.")
    return parts.path,q["material"],q["support"]=="1"

class Handler(BaseHTTPRequestHandler):
    def cors(self):
        if self.headers.get("Origin")==ORIGIN:
            self.send_header("Access-Control-Allow-Origin",ORIGIN);self.send_header("Vary","Origin")
    def reply(self,status,data,mime="application/json"):
        if isinstance(data,dict): data=json.dumps(data,ensure_ascii=False).encode("utf-8")
        self.send_response(status);self.cors();self.send_header("Content-Type",mime);self.send_header("Cache-Control","no-store");self.send_header("X-Content-Type-Options","nosniff");self.send_header("Content-Length",str(len(data)));self.end_headers()
        if data: self.wfile.write(data)
    def error(self,code,message): self.reply(code,{"error":message})
    def allowed(self): return self.headers.get("Origin")==ORIGIN
    def do_OPTIONS(self):
        if not self.allowed(): return self.error(403,"Origen no autoritzat.")
        p=urlsplit(self.path).path
        if not (p in ("/health","/slice","/jobs") or re.fullmatch(r"/jobs/[a-f0-9]{64}(/file)?",p)): return self.error(404,"Ruta no disponible.")
        self.send_response(204);self.cors();self.send_header("Access-Control-Allow-Methods","GET, POST, OPTIONS");self.send_header("Access-Control-Allow-Headers","Content-Type");self.send_header("Access-Control-Max-Age","600");self.send_header("Content-Length","0");self.end_headers()
    def do_GET(self):
        if self.path=="/healthz": return self.reply(200,{"ok":True})
        if self.path=="/health":
            if self.headers.get("Origin") not in (None,ORIGIN):return self.error(403,"Origen no autoritzat.")
            return self.reply(200,{"ready":READY,"state":STATE,"profile":PROFILE,"materials":sorted(TESTED),"jobs":True,"jobTtlSeconds":3600,"maxTriangles":600000,"maxStlBytes":LIMIT,"chunkUpload":False})
        if not self.allowed(): return self.error(403,"Origen no autoritzat.")
        m=re.fullmatch(r"/jobs/([a-f0-9]{64})(/file)?",self.path)
        if not m:return self.error(404,"Ruta no disponible.")
        with LOCK:
            prune();j=JOBS.get(m[1])
            if not j: return self.error(404,"Treball caducat o desconegut.")
            if m[2]:
                if j["state"]!="ready": return self.error(409,"G-code encara no preparat.")
                data=j["raw"];mime="application/octet-stream"
            else: data={k:v for k,v in j.items() if k not in ("raw","updated","fingerprint")};mime="application/json"
        return self.reply(200,data,mime)
    def do_POST(self):
        if not self.allowed(): return self.error(403,"Origen no autoritzat.")
        if not READY: return self.error(503,STATE)
        try: path,material,support=config(self.path)
        except ValueError as e:return self.error(400,str(e))
        if path not in ("/slice","/jobs"):return self.error(404,"Ruta no disponible.")
        if self.headers.get("Content-Type","").split(";")[0]!="application/octet-stream" or self.headers.get("Transfer-Encoding"):return self.error(415,"Cal un STL binari.")
        try: size=int(self.headers.get("Content-Length","0"))
        except ValueError:return self.error(400,"Mida incorrecta.")
        if size<84 or size>LIMIT:return self.error(413,"STL superior al límit o buit.")
        if path=="/slice":
            if not SLOT.acquire(False):return self.error(429,"Laminador ocupat; torna-ho a provar.")
            try:
                self.connection.settimeout(45);data=self.rfile.read(size);g=slice_stl(data,material,support)
                return self.reply(200,g,"application/octet-stream")
            except Exception as e:return self.error(422,str(e)[:280])
            finally:SLOT.release()
        try:
            self.connection.settimeout(60);data=self.rfile.read(size);check_stl(data)
        except Exception as e:
            return self.error(422,str(e)[:280])
        # Do not delete an accepted job if its HTTP response is interrupted.
        # A retry of the same model/options shares the existing calculation.
        import hashlib
        fingerprint=hashlib.sha256(data).hexdigest()+":"+material+":"+str(support)
        with LOCK:
            prune()
            existing=next((t for t,j in JOBS.items() if j.get("fingerprint")==fingerprint and j["state"] in {"queued","slicing","ready"}),None)
            if existing:
                token=existing
                state=JOBS[token]["state"]
            else:
                if any(j["state"] in {"queued","slicing"} for j in JOBS.values()):
                    return self.error(429,"Laminador ocupat; torna-ho a provar.")
                token=secrets.token_hex(32)
                JOBS[token]={"state":"queued","updated":time.time(),"fingerprint":fingerprint}
                state="queued"
                threading.Thread(target=job_run,args=(token,data,material,support),daemon=True).start()
        try:
            return self.reply(202,{"job":token,"state":state})
        except (BrokenPipeError,ConnectionResetError):
            print("Job accepted; client disconnected before response",flush=True)
    def log_message(self,fmt,*args): print(self.command,urlsplit(self.path).path.split("/")[1:2],args[1] if len(args)>1 else "",flush=True)

if __name__=="__main__":
    threading.Thread(target=selftest,daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0",int(os.environ.get("PORT","10000"))),Handler).serve_forever()
