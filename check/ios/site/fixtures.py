"""Forecasts in the National Weather Service's gridpoint format, for tests. Times are UTC, amounts mm, temperatures °C, wind km/h."""
from datetime import datetime, timedelta, timezone
UTC=timezone.utc
def iso(t): return t.strftime("%Y-%m-%dT%H:%M:%S+00:00")
def dur(h):
    d,h=divmod(int(h),24); return "P"+(f"{d}D" if d else "")+(f"T{h}H" if h or not d else "")
def spans(start,step,values,merge=False):
    out=[]; t=start
    for v in values:
        if merge and out and out[-1][2]==v: out[-1][1]+=step
        else: out.append([t,step,v])
        t+=timedelta(hours=step)
    return [{"validTime":f"{iso(a)}/{dur(h)}","value":v} for a,h,v in out]
def grid(now,inches,temps,gusts=None,pop=None,kinds=None,ice=None,merge=False,updated=1,drop=(),days=None):
    """inches: 6-hour blocks from the block that holds `now`. temps: °F by the hour from 6 hours before now."""
    base=now.replace(minute=0,second=0,microsecond=0); block=base-timedelta(hours=base.hour%6); hour=base-timedelta(hours=6)
    n=len(inches); temps=list(temps); temps+= [temps[-1]]*(120-len(temps))
    gusts=gusts or [20]*120; gusts=list(gusts)+[gusts[-1]]*(120-len(gusts))
    pop=pop or [90 if v else 15 for v in inches]; kinds=kinds or ["snow_showers" if v else None for v in inches]
    p={"updateTime":iso(now-timedelta(hours=updated)),
       "temperature":{"uom":"wmoUnit:degC","values":spans(hour,1,[round((t-32)/1.8,4) for t in temps],True)},
       "windGust":{"uom":"wmoUnit:km_h-1","values":spans(hour,1,[round(g*1.609344,3) for g in gusts],True)},
       "probabilityOfPrecipitation":{"uom":"wmoUnit:percent","values":spans(block,6,pop,True)},
       "snowfallAmount":{"uom":"wmoUnit:mm","values":spans(block,6,[round(v*25.4,3) for v in inches],merge)},
       "iceAccumulation":{"uom":"wmoUnit:mm","values":spans(block,6,[round(v*25.4,3) for v in (ice or [0]*n)],True)},
       "weather":{"values":[{"validTime":x["validTime"],"value":[{"coverage":"likely" if x["value"] else None,"weather":x["value"],"intensity":None,"visibility":{"unitCode":"wmoUnit:km","value":None},"attributes":[]}]} for x in spans(block,6,kinds,True)]}}
    for k in drop: p.pop(k)
    return {"type":"Feature","properties":p}
def ramp(*pts):
    """ramp((0,30),(20,10)) → °F for each hour, straight lines between the points"""
    out=[]
    for (a,x),(b,y) in zip(pts,pts[1:]): out+=[round(x+(y-x)*(k-a)/(b-a)) for k in range(a,b)]
    return out+[pts[-1][1]]
