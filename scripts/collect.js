import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { arc, collect, summarize } from "../src/collector.ts";
const sno="https://outage-pmtiles-prod-cntr.whiteplant-5e2d905c.westus2.azurecontainerapps.io/incidents/7/20/44.mvt";
async function snohomish(){
 const response=await fetch(sno,{signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("Tile HTTP "+response.status);
 const tile=new VectorTile(new PbfReader(new Uint8Array(await response.arrayBuffer())));
 const layer=tile.layers.incidents;
 if(!layer)throw Error("Unverified incident layer");
 return summarize("sno",Array.from({length:layer.length},(_,i)=>{
  const p=layer.feature(i).properties;
  const [w,s,e,n]=JSON.parse(p.IncidentBounds);
  return {id:p.IncidentId,n:p.CustomersImpacted,lng:(w+e)/2,lat:(s+n)/2,updated:Date.parse(p.Updated),cause:p.Cause};
 }));
}
const data=await collect(key=>key==="sno"?snohomish():arc(key));
console.log(JSON.stringify(data));
if(!Object.values(data.feeds).some(feed=>feed.state==="ok"))process.exitCode=1;
