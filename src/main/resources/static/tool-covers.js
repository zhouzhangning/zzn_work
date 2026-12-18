// Original vector covers for the tool library. No remote assets.
function cover(kind,uid){
 const s='z'+uid,fl='url(#'+s+'f)',g='url(#'+s+'g)',h='url(#'+s+'h)',b='url(#'+s+'b)';
 const theme=[
 ['#ece7ff','#c1b3ff','#6a4ce5','#9c88ff','#4532ab'],
 ['#e0f1ff','#a5d1fc','#297be6','#73b7ff','#0b57c2'],
 ['#ddf6f2','#97dcd1','#009884','#62dbc6','#057366'],
 ['#fff1df','#ffca9c','#f16f2c','#ffad66','#c74016'],
 ['#f6e8ff','#dec2ff','#9141da','#ce8cfa','#7430bc'],
 ['#e7ecff','#a9c0fa','#4464dc','#93a4ff','#243e97']
 ][kind%6];
 const [bg,shade,main,tint,deep]=theme,fill=(id,a,c,xy='x2="1" y2="1"')=>`<linearGradient id="${s+id}" ${xy}><stop stop-color="${a}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
 const group=(spec,inner)=>'<g '+spec+'>'+inner+'</g>',shadow=inner=>group('filter="url(#'+s+'shadow)"',inner);
 const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const rect=(x,y,w,k,r,color,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${k}" rx="${r}" fill="${color}" ${more}/>`;
 const layer=(y,c,edge)=>`<g transform="translate(200 ${y})"><path d="M-93 0v9q0 4 6 7l78 34q9 4 18 0l78-34q6-3 6-7V0" fill="${edge}"/><path d="M-87 -6l78-34q9-4 18 0l78 34q12 6 0 12L9 40q-9 4-18 0L-87 6q-12-6 0-12Z" fill="${c}" stroke="#ffffffaa" stroke-width="1.3"/></g>`;
 const ellipse=(x,y,rx,ry,color)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
 let art='';
 if(kind===0){
  art=shadow(layer(92,g,deep)+layer(78,'#b6a9ff',main)+layer(61,h,'#9d8cfe'));
  art+=`<g transform="matrix(.94 .415 -.94 .415 200 26)">
   ${rect(2,2,80,80,4,'white')}${rect(2,2,80,13,3,g)}
   ${times(5,i=>rect(3,18+13*i,24,10,1,i%2?'#ded9ff':'#ccc3ff')+rect(30,18+13*i,24,10,1,'#f2f0ff')+rect(57,18+13*i,24,10,1,i===2?'#8e79f2':'#e7e1ff'))}
   ${times(3,i=>rect(7+27*i,7,13,3,1,'#ffffffb8'))}</g>`;
  art+=shadow(`<g transform="translate(225 30) skewY(-22)">${rect(2,4,48,45,10,deep)}${rect(0,0,47,45,10,g,'stroke="#bdabff"')}<text x="22" y="30" fill="white" font-family="Georgia" font-size="26" font-style="italic" font-weight="bold" text-anchor="middle">ƒx</text></g>`);
 }else if(kind===1){
  art=shadow(`<g transform="translate(206,80) rotate(-13) skewX(10)">${rect(-74,-48,148,100,10,deep)}${rect(-74,-52,148,100,10,g,'stroke="#6fbbff" stroke-width="1.4"')}${rect(-67,-46,134,87,7,deep)}</g>
  <g transform="translate(192,72) rotate(-9) skewX(10)">
   ${rect(-57,-53,114,112,5,'#c7e2ff') }${rect(-57,-56,114,112,5,h,'stroke="white"')}
   ${rect(-43,-42,45,6,2,main)}${rect(-43,-29,67,3,1.4,'#bdd5f8')}
   ${rect(21,-44,22,13,4,'#c9e4ff')}<path d="M-43-18H43" stroke="#a5c7ec" stroke-dasharray="3 2"/>
   ${times(3,i=>rect(-43,-10+i*11,50-i*8,4,1.6,'#9ec2ef')+rect(18,-10+i*11,23,4,1.6,main))}
   <path d="M-43 24H43" stroke="#c1d9fe"/>
   ${times(22,i=>rect(-43+2.6*i,30,[1,1.9,.8,1.3][i%4],14,0,deep))}
  </g>`);
  art+=shadow(`<g transform="translate(265 96) rotate(-13)">${ellipse(1,5,25,22,deep)}${ellipse(0,0,25,22,g)}<ellipse rx="24.5" ry="21.5" fill="none" stroke="#a8dcff" stroke-width="2"/><path d="m-10-1 7 8 14-14" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`);
 }else if(kind===2){
  const ring=(x,y,r,ht,c,col)=>`<g transform="translate(${x} ${y})"><path d="M-${r} 0v${ht}a${r} ${r/2} 0 0 0 ${r*2} 0V0" fill="${col}"/>${ellipse(0,0,r,r/2,c)}<ellipse rx="${r-1}" ry="${r/2-1}" fill="none" stroke="white" stroke-width="1.5" opacity=".7"/>${ellipse(0,0,r*.44,r*.22,deep)}${ellipse(0,3,r*.36,r*.14,col)}</g>`;
  art=shadow(layer(91,g,deep)+layer(84,h,tint)+times(4,i=>ellipse([131,200,269,200][i],[84,114,84,54][i],6,3,main))+ring(200,80,51,13,h,b)+ring(200,64,32,16,g,b));
  art+=`<g stroke="${main}" stroke-width="1" stroke-dasharray="3 3" fill="none"><path d="M162 32V83M238 32V83M200 29V76"/><ellipse cx="200" cy="45" rx="64" ry="31"/></g>`;
  art+=shadow(ring(200,33,46,13,h,b)+times(6,i=>ellipse(200+34*Math.cos(Math.PI*i/3),33+17*Math.sin(Math.PI*i/3),4.9,2.5,main)));
  art+=`<g fill="none" stroke="${deep}" opacity=".72"><path d="M260 30h31m-20 40h20m-6 0V30m-4 5 4-5 4 5m-8 30 4 5 4-5M114 106l-22 10m76 11-22 11m-47-26 54 22"/></g>`;
 }else if(kind===3){
  art=shadow(`<g transform="translate(199 81) rotate(-12) skewX(12)">${rect(-64,-54,128,114,13,deep)}${rect(-64,-59,128,112,13,g,'stroke="#fff3dc"')}${rect(-58,-53,116,100,9,'#74331f')}${rect(-54,-49,108,92,7,'#452522')}
  ${times(9,i=>rect(-45+i*10,-43,1,79,.5,'#ffffff14'))}
  ${times(8,i=>rect(-48,-38+i*10,96,1,.5,'#ffffff15'))}
  ${ellipse(0,-1,37,34,'#271b1a') }${ellipse(0,-4,37,34,g)}${ellipse(0,-4,29,27,'#ffddad') }${ellipse(0,-4,25,23,'#6b3627') }${ellipse(0,-4,20,18,'#351f1f') }${ellipse(-6,-10,8,7,'#ffffff36')}
  <g fill="none" stroke="#ffe9cb" stroke-width="2.8" stroke-linecap="round"><path d="M-43-29v-11h13M43-29v-11H30M-43 21v11h13M43 21v11H30"/></g></g>`);
  art+=`<path d="m105 100 178-38" stroke="#ff7221" stroke-width="8" opacity=".56"/><path d="m105 100 178-38" stroke="white" stroke-width="2" />`;
 }else if(kind===4){
  art=shadow(`<g transform="translate(200 78) rotate(-10)">${rect(-111,-28,222,64,25,deep)}${rect(-111,-34,222,64,25,g,'stroke="#f6e6ff" stroke-width="2"')}
   ${times(35,i=>{let y=.8*(9+40*Math.pow(Math.sin((i+1)*2.2),2)*Math.pow(Math.sin(Math.PI*i/34),1.8));return rect(-103+6*i,-y/2-2,3.7,y,1.9,i>26?'#ffffff77':'white')})}</g>`);
  art+=shadow(`<g transform="translate(253 101) rotate(8)">${rect(-28,-21,56,46,12,tint)}${rect(-28,-25,56,46,12,h)}<path d="M-13-9h26M-13 0h20M-13 9h10" stroke="${main}" stroke-linecap="round" stroke-width="4"/></g>`);
 }else{
  art=shadow(`<g transform="translate(199 77) skewY(-7) rotate(4)">
   ${rect(-78,-47,162,105,13,deep)}${rect(-82,-53,162,105,13,h,'stroke="white" stroke-width="2"')}
   ${rect(-73,-32,144,74,8,'#202f68')}
   ${times(3,i=>ellipse(-68+10*i,-42,2.6,2.6,[main,tint,deep][i]))}
   <path d="m-52-9 12 11-12 11m20 0h20" fill="none" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
   ${times(3,i=>rect(9,-13+12*i,[41,32,48][i],4,2,[tint,'#ffffff77','#ffffff45'][i]))}</g>`);
  art+=shadow(`<g transform="translate(258 94) rotate(8)">${rect(-23,-18,47,46,12,deep)}${rect(-23,-23,47,46,12,g,'stroke="#819af6"') }${times(4,i=>rect(-12+14*(i%2),-12+14*Math.floor(i/2),10,10,3,'white'))}</g>`);
 }
 return `<svg viewBox="0 0 400 154" preserveAspectRatio="xMidYMid slice" class="art" aria-hidden="true">
 <defs>${fill('f',bg,shade)}${fill('g',tint,main)}${fill('h','#ffffff',bg)}${fill('b',main,tint,'x2="1" y2="0"')}<pattern id="${s}dots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="4" cy="5" r=".79" fill="${deep}" opacity=".19"/></pattern><filter id="${s}shadow" x="-50%" y="-70%" width="200%" height="260%"><feDropShadow dx="0" dy="7" stdDeviation="6" flood-color="${deep}" flood-opacity=".24"/></filter></defs>
 ${rect(0,0,400,154,0,fl)}<path d="M0 156V0H298L142 154Z" fill="white" opacity=".1"/>${rect(0,0,400,154,0,'url(#'+s+'dots)')}
 <g transform="translate(201 82) rotate(-12)" stroke="white" stroke-width="1" opacity=".48" fill="none"><ellipse rx="136" ry="44"/><ellipse rx="168" ry="56"/></g><circle cx="68" cy="96" r="3" fill="#ffffffc9"/><circle cx="329" cy="57" r="2.7" fill="white"/>
 <g transform="translate(16 6) scale(.92)">${art}</g></svg>`
}
