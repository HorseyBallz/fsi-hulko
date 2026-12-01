// in a file of its own (like sw-reg.js): the site's Content-Security-Policy (_headers) allows no inline script
// a version picked in Version history (fit-pin) opens instead, before this one reads your data; an old version's address that
// shows this page (the offline worker had no copy of it, or the site no longer has it) comes back here and says so
try{if(location.pathname.startsWith("/v/"))location.replace("/?offline-pin");else{const p=localStorage.getItem("fit-pin");if(p&&/^\d+\.\d+\.\d+$/.test(p)&&location.search!=="?offline-pin")location.replace("/v/"+p+"/")}}catch(e){}
