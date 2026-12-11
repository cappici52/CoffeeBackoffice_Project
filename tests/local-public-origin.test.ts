import { expect,test } from 'vitest';
import type { NetworkInterfaceInfo } from 'node:os';
import { readConfig } from '../src/config.js';
import { localPublicOrigin } from '../src/local-public-origin.js';
const entry=(address:string)=>({address,family:'IPv4',internal:false} as NetworkInterfaceInfo);
const config=(extra:NodeJS.ProcessEnv={})=>readConfig({DATABASE_URL:'postgresql://test:test@localhost/test',PUBLIC_ORIGIN:'http://10.75.121.79:3001',...extra});
test('stale private QR address follows a single current Wi-Fi address without changing table tokens',()=>{
 expect(localPublicOrigin(config(),{'Wi-Fi':[entry('192.168.1.38')],'vEthernet (WSL)':[entry('172.20.1.1')]})).toBe('http://192.168.1.38:3001');
});
test('configured production and domain origins remain explicit',()=>{
 const interfaces={'Wi-Fi':[entry('192.168.1.38')]};
 expect(localPublicOrigin(config({NODE_ENV:'production',APP_ORIGIN:'https://coffee.example',PUBLIC_ORIGIN:'https://coffee.example'}),interfaces)).toBe('https://coffee.example');
 expect(localPublicOrigin(config({PUBLIC_ORIGIN:'https://demo.example'}),interfaces)).toBe('https://demo.example');
 expect(localPublicOrigin(config({PUBLIC_ORIGIN:'http://localhost:3001'}),interfaces)).toBe('http://localhost:3001');
});
test('no guessing on ambiguous/disconnected networks and no changing valid local addresses',()=>{
 expect(localPublicOrigin(config(),{})).toBe('http://10.75.121.79:3001');
 expect(localPublicOrigin(config(),{WiFi:[entry('192.168.1.38')],Ethernet:[entry('192.168.2.3')]})).toBe('http://10.75.121.79:3001');
 expect(localPublicOrigin(config(),{WiFi:[entry('10.75.121.79')]})).toBe('http://10.75.121.79:3001');
});
