<?php
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; media-src 'self' blob:; style-src 'unsafe-inline'; base-uri 'none'");
$cookie=$_COOKIE['__Host-klok']??'';
$a=json_decode((string)@file_get_contents(__DIR__.'/klok-prive/account.json'),true);
if(!is_string($cookie)||!isset($a['device'])||!hash_equals($a['device'],hash('sha256',$cookie))){http_response_code(403);exit;}
?>
<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#65151d;color:white;font: bold 16px system-ui}main{display:flex;align-items:center;gap:12px;padding-right:180px;height:76px}video{width:96px;height:72px}body.zorgwacht{background:transparent}body.zorgwacht main{visibility:hidden}</style>
<main>Babyfoon laden…</main><script type="module" src="/beheer/baby.js?v=12"></script></html>
