import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';
import { isIPv4 } from 'node:net';
import type { Config } from './config.js';

function privateIp(value:string){
  if(!isIPv4(value))return false;
  const [a,b]=value.split('.').map(Number);
  return a===10||(a===172&&b!==undefined&&b>=16&&b<=31)||(a===192&&b===168);
}
// Only repair a stale private LAN address in local development. Configured
// domains, loopback URLs and production origins remain explicit operator choices.
export function localPublicOrigin(config:Config,interfaces:NodeJS.Dict<NetworkInterfaceInfo[]>=networkInterfaces()){
  const configured=config.PUBLIC_ORIGIN??config.APP_ORIGIN;
  const url=new URL(configured);
  if(config.NODE_ENV!=='development'||!privateIp(url.hostname))return configured;
  const entries=Object.entries(interfaces).flatMap(([name,list])=>(list??[])
    .filter(i=>!i.internal&&i.family==='IPv4'&&privateIp(i.address)).map(i=>({name,address:i.address})));
  if(entries.some(i=>i.address===url.hostname))return configured;
  const addresses=[...new Set(entries.filter(i=>!/vpn|tailscale|zerotier|virtual|vethernet|wsl|docker|loopback|\btun\d|\butun\d|\btap\b/i.test(i.name)).map(i=>i.address))];
  if(addresses.length!==1)return configured;
  url.hostname=addresses[0]!;
  return url.origin;
}
