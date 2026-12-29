import * as esbuild from 'esbuild';
import fs from 'fs';
const r = await esbuild.build({ entryPoints:['src/main.js'], bundle:true, minify:true, format:'iife', write:false, target:'es2019', charset:'utf8' });
const js = r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html', fs.readFileSync('src/index.html','utf8').replace('/*THEME_CSS*/',()=>fs.readFileSync('src/theme.css','utf8')).replace('/*BUNDLE*/', () => js).replace('/*PRO_CSS*/',()=>fs.readFileSync('src/pro.css','utf8').replace('/*FONT*/',fs.readFileSync('src/assets/arabic.woff').toString('base64'))));

