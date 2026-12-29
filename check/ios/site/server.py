"""Serves dist/ the way GitHub Pages does, at /plow-weather/, with a made-up storm in place of the Weather Service.
/__off cuts everything (no signal), /__on brings it back, /__log lists what was asked for, /__state?name=... picks another forecast."""
import hashlib, http.server, json, pathlib, sys, threading, urllib.parse
from datetime import datetime, timedelta, timezone
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from fixtures import grid, ramp
ROOT=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else pathlib.Path(__file__).parent.parent/"dist"); PORT=int(sys.argv[1]) if len(sys.argv)>1 else 8030
HERE=f"http://localhost:{PORT}"; off=False; log=[]; state="storm"; extra=b""
TYPES={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".png":"image/png",".webmanifest":"application/manifest+json"}
def forecast(town):
    now=datetime.now(timezone.utc); cold=ramp((0,31),(6,28),(16,15),(24,8),(30,16),(40,24),(60,20)); lake=ramp((0,34),(6,32),(21,15),(26,13),(30,18),(40,26),(60,22))
    snow={"storm":([0,.9,1.8,.9,.3]+[0]*9,[.2,2.2,2.6,1.2,.2]+[0]*9),"none":([0]*14,[0]*14)}[state]
    return grid(now,snow[0] if town=="46,54" else snow[1],cold if town=="46,54" else lake)
class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*a): pass
    def send(self,body,kind="application/json",code=200,**head):
        self.send_response(code); self.send_header("Content-Type",kind); self.send_header("Content-Length",str(len(body)))
        for k,v in head.items(): self.send_header(k.replace("_","-"),v)
        self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        global off,state,extra
        url=urllib.parse.urlparse(self.path); path=url.path
        if path=="/__on": off=False; return self.send(b"on","text/plain")
        if path=="/__off": off=True; return self.send(b"off","text/plain")
        if path=="/__log": return self.send(json.dumps(log).encode())
        if path=="/__state": state=urllib.parse.parse_qs(url.query)["name"][0]; return self.send(b"ok","text/plain")
        if path=="/__edit": extra=urllib.parse.parse_qs(url.query,keep_blank_values=True)["title"][0].encode(); return self.send(b"ok","text/plain")
        if off: self.close_connection=True; return self.connection.close()
        log.append(path+(" 304" if False else ""))
        if path.startswith("/nws/points/"): return self.send(json.dumps({"properties":{"forecastGridData":f"{HERE}/nws/gridpoints/BUF/"+("46,54" if "42.98" in path else "38,46")}}).encode(),Access_Control_Allow_Origin="*")
        if path.startswith("/nws/gridpoints/"): return self.send(json.dumps(forecast(path.rsplit("/",1)[1])).encode(),Access_Control_Allow_Origin="*")
        if path=="/plow-weather": return self.send(b"","text/html",301,Location="/plow-weather/")
        if not path.startswith("/plow-weather/"): return self.send(b"not found","text/plain",404)
        f=ROOT/(path[len("/plow-weather/"):] or "index.html")
        if f.is_dir():
            if not path.endswith("/"): return self.send(b"","text/html",301,Location=path+"/")
            f=f/"index.html"
        if not f.is_file(): return self.send(b"not found","text/plain",404)
        body=f.read_bytes()
        if f==ROOT/"index.html":
            body=body.replace(b'API = "https://api.weather.gov"',f'API = "{HERE}/nws"'.encode())
            if extra: body=body.replace(b"<title>Plow weather | Saber</title>",b"<title>"+extra+b"</title>")
        tag='"'+hashlib.sha1(body).hexdigest()[:12]+'"'
        if self.headers.get("If-None-Match")==tag: self.send_response(304); self.send_header("ETag",tag); self.send_header("Cache-Control","max-age=600"); self.send_header("Content-Length","0"); return self.end_headers()
        self.send(body,TYPES.get(f.suffix,"application/octet-stream"),ETag=tag,Cache_Control="max-age=600")
class Server(http.server.ThreadingHTTPServer): daemon_threads=True; allow_reuse_address=True
if __name__=="__main__": print("serving",ROOT,"at",HERE+"/plow-weather/",flush=True); Server(("",PORT),Handler).serve_forever()
