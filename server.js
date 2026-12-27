'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const ADMIN_USER = process.env.ADMIN_USER || 'Admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_PASSWORD) {
  throw new Error('ADMIN_PASSWORD belum diatur!');
}
const sessions = new Set();
const files = {
  pendidikan: 'pendidikan.json', kecamatan: 'kecamatan.geojson', kelurahan: 'kelurahan.geojson',
  rumah_sakit: 'rumah_sakit.geojson', puskesmas: 'puskesmas.geojson', klinik: 'klinik.geojson', longsor: 'longsor.json'
};
app.use(express.json({limit:'20mb'}));
app.use(express.static(ROOT));
function auth(req,res,next) {
  const header=req.headers.authorization||''; const token=header.startsWith('Bearer ')?header.slice(7):'';
  if (!token || !sessions.has(token)) return res.status(401).json({error:'Sesi Admin tidak valid. Silakan login kembali.'});
  next();
}
function fileFor(key) { if(!Object.prototype.hasOwnProperty.call(files,key)) return null; return path.join(DATA,files[key]); }
function validate(key,value) {
  if (key==='kecamatan'||key==='kelurahan'||key==='rumah_sakit'||key==='puskesmas'||key==='klinik') {
    if (!value || value.type!=='FeatureCollection' || !Array.isArray(value.features)) throw new Error('Dataset harus berupa GeoJSON FeatureCollection dengan array features.');
  } else if (key==='pendidikan') {
    if (!value || !Array.isArray(value.data_pendidikan)) throw new Error('Data pendidikan harus memiliki array data_pendidikan.');
  } else if (key==='longsor') {
    if (!Array.isArray(value)) throw new Error('Data longsor harus berupa array JSON.');
  }
}
app.post('/api/admin/login',(req,res)=>{
  const {username,password}=req.body||{};
  if(username!==ADMIN_USER || password!==ADMIN_PASSWORD) return res.status(401).json({error:'Username atau password salah.'});
  const token=crypto.randomBytes(32).toString('hex'); sessions.add(token); res.json({token,user:ADMIN_USER});
});
app.get('/api/admin/me',auth,(req,res)=>res.json({user:ADMIN_USER,authenticated:true}));
app.post('/api/admin/logout',auth,(req,res)=>{const token=(req.headers.authorization||'').slice(7);sessions.delete(token);res.json({success:true});});
app.get('/api/admin/data/:key',auth,(req,res)=>{
  const file=fileFor(req.params.key); if(!file) return res.status(404).json({error:'Dataset tidak dikenal.'});
  try { res.json({key:req.params.key,data:JSON.parse(fs.readFileSync(file,'utf8'))}); }
  catch(error){res.status(500).json({error:'Gagal membaca data: '+error.message});}
});
app.put('/api/admin/data/:key',auth,(req,res)=>{
  const key=req.params.key, file=fileFor(key); if(!file) return res.status(404).json({error:'Dataset tidak dikenal.'});
  try {
    const value=req.body && req.body.data; validate(key,value);
    const backup=file+'.bak'; if(fs.existsSync(file)) fs.copyFileSync(file,backup);
    fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n','utf8');
    res.json({success:true,message:'Data berhasil disimpan.',backup:path.basename(backup)});
  } catch(error) { res.status(400).json({error:error.message}); }
});
app.get('/api/health',(req,res)=>res.json({status:'ok',application:'Web GIS Kabupaten Alor'}));
// ============================================
// API INFORMASI HALAMAN TENTANG WEB GIS ALOR
// ============================================

app.get('/api/tentang', (req, res) => {
    res.json({
        success: true,
        kabupaten: 'Alor',
        aplikasi: 'Web GIS Kabupaten Alor',
        halaman: 'Tentang',
        pesan: 'Informasi halaman Tentang berhasil dimuat.'
    });
});
app.listen(PORT,()=>console.log(`Web GIS Kabupaten Alor berjalan di http://localhost:${PORT}`));
