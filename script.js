// ======= VARIÁVEIS GLOBAIS E ELEMENTOS =======
let lastScreen = "menu";

const settingsPopup = document.getElementById("settings-popup");
const bgMusic = document.getElementById("bg-music");
const musicButton = document.getElementById("toggle-music");
const volumeRange = document.getElementById("volume");
const nomeInput = document.getElementById("nome");

const playBtn = document.getElementById("play-btn");
const controlsBtn = document.getElementById("controls-btn");
const controlsBtn2 = document.getElementById("controls-btn-2");
const settingsBtn = document.getElementById("settings-btn");
const settingsBtn2 = document.getElementById("settings-btn-2");
const settingsClose = document.getElementById("settings-close");
const exitBtn = document.getElementById("exit-btn");
const rankingBtn = document.getElementById("ranking-btn");
const rankingBack = document.getElementById("ranking-back");
const controlsBack = document.getElementById("controls-back");

const canvas = document.getElementById("game");
const ctx = canvas ? canvas.getContext("2d") : null;
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas ? nextCanvas.getContext("2d") : null;

const scoreEl = document.getElementById("score");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");
const timeEl = document.getElementById("time");
const gameOverScreen = document.getElementById("game-over");

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// ====== TETROMINOS & CORES ======
const tetrominos = {
  I: [[1,1,1,1]],
  O: [[1,1],[1,1]],
  T: [[0,1,0],[1,1,1]],
  S: [[0,1,1],[1,1,0]],
  Z: [[1,1,0],[0,1,1]],
  J: [[1,0,0],[1,1,1]],
  L: [[0,0,1],[1,1,1]],
};

const colors = {
  I: "cyan",
  O: "yellow",
  T: "purple",
  S: "green",
  Z: "red",
  J: "blue",
  L: "orange"
};

// ====== ESTADO DO JOGO ======
let board = Array.from({length: ROWS}, () => Array(COLS).fill("black"));
let piece = null;
let nextPiece = null;
let score = 0, lines = 0, level = 0;
let startTime = Date.now();
let gameOver = false;
let paused = false;
let dropCounter = 0;
let dropInterval = 1000;

// ====== MÚSICA (CORRIGIDO — SEM DUPLICAR VARIÁVEIS) ======
let musicOn = false;

// carrega preferência anterior
try {
  const savedMusicOn = localStorage.getItem("trontrisMusicOn");
  if (savedMusicOn !== null) musicOn = savedMusicOn === "true";
} catch(e){}

function updateMusicButtonLabel(){
  if (!musicButton) return;
  musicButton.textContent = musicOn ? "🔇 Desligar" : "🔊 Ligar";
}

async function tryPlayMusic(){
  if (!bgMusic) return;
  try { bgMusic.load(); } catch(e){}
  if (volumeRange) bgMusic.volume = parseFloat(volumeRange.value || 0.5);
  await bgMusic.play();
  musicOn = true;
  updateMusicButtonLabel();
  localStorage.setItem("trontrisMusicOn","true");
}

function stopMusic(){
  bgMusic.pause();
  bgMusic.currentTime = 0;
  musicOn = false;
  updateMusicButtonLabel();
  localStorage.setItem("trontrisMusicOn","false");
}

if (musicButton) {
  musicButton.addEventListener("click", async () => {
    try { bgMusic.load(); } catch(e){}
    if (!musicOn) {
      try { await tryPlayMusic(); }
      catch(e){ musicButton.textContent="🔊 Clique novamente para ativar o áudio"; }
    } else {
      stopMusic();
    }
  });
}

function unlockAudioOnFirstGesture(){
  const onFirst = async () => {
    if (musicOn && bgMusic.paused) {
      tryPlayMusic();
    }
    document.removeEventListener("pointerdown", onFirst);
  };
  document.addEventListener("pointerdown", onFirst, { once:true });
}

if (volumeRange && bgMusic) {
  volumeRange.addEventListener("input", (e)=>{
    const vol = parseFloat(e.target.value);
    bgMusic.volume = vol;
    localStorage.setItem("trontrisMusicVolume", vol);
  });
  const savedVol = localStorage.getItem("trontrisMusicVolume");
  bgMusic.volume = savedVol ? parseFloat(savedVol) : parseFloat(volumeRange.value || 0.5);
}

// ====== FUNÇÕES DE UTILIDADE / JOGO (IGUAL AO SEU) ======
function randomPiece(){
  const keys = Object.keys(tetrominos);
  const randKey = keys[Math.floor(Math.random()*keys.length)];
  const shape = tetrominos[randKey].map(r => r.slice());
  return { shape, color: colors[randKey], x: 3, y: 0 };
}

function showScreen(screen) {
  lastScreen = document.querySelector(".screen.active")?.id?.replace("-screen","") || "menu";
  if ((screen==="controls" || screen==="settings" || screen==="ranking") && lastScreen==="game") paused=true;
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(screen+"-screen")?.classList.add("active");
  if (screen==="ranking") renderRanking();
}

function returnFromControls(){
  if (lastScreen==="game") paused=false;
  showScreen(lastScreen);
}

function openSettings(){
  settingsPopup.classList.add("active");
  if (document.getElementById("game-screen").classList.contains("active")) paused=true;
}

function closeSettings(){
  settingsPopup.classList.remove("active");
  if (document.getElementById("game-screen").classList.contains("active")) paused=false;
}

function drawBlock(ctxRef,x,y,size,color){
  ctxRef.fillStyle=color;
  ctxRef.fillRect(x*size,y*size,size,size);
  ctxRef.strokeStyle="#000";
  ctxRef.strokeRect(x*size,y*size,size,size);
}

function drawBoard(){
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      drawBlock(ctx,c,r,BLOCK,board[r][c]);
    }
  }
}

function drawPiece(p){
  if (!p) return;
  p.shape.forEach((row,r)=>{
    row.forEach((val,c)=>{ if(val) drawBlock(ctx,p.x+c,p.y+r,BLOCK,p.color); });
  });
}

function drawNext(){
  nextCtx.clearRect(0,0,nextCanvas.width,nextCanvas.height);
  const maxCells=4;
  const size=Math.floor(Math.min(nextCanvas.width,nextCanvas.height)/maxCells);
  const shapeW=nextPiece.shape[0].length;
  const shapeH=nextPiece.shape.length;
  const offX=Math.floor((maxCells-shapeW)/2);
  const offY=Math.floor((maxCells-shapeH)/2);
  nextPiece.shape.forEach((row,r)=>{
    row.forEach((val,c)=>{
      if(val){
        const x=(c+offX)*size;
        const y=(r+offY)*size;
        nextCtx.fillStyle=nextPiece.color;
        nextCtx.fillRect(x,y,size,size);
        nextCtx.strokeStyle="black";
        nextCtx.strokeRect(x,y,size,size);
      }
    });
  });
}

function collision(tempPiece=piece){
  for(let r=0;r<tempPiece.shape.length;r++){
    for(let c=0;c<tempPiece.shape[r].length;c++){
      if(tempPiece.shape[r][c]){
        let nx=tempPiece.x+c, ny=tempPiece.y+r;
        if(nx<0||nx>=COLS||ny>=ROWS || (ny>=0 && board[ny][nx]!=="black")) return true;
      }
    }
  }
  return false;
}

function moveDown(){
  piece.y++;
  if(collision()){
    piece.y--;
    lockPiece();
    piece=nextPiece;
    nextPiece=randomPiece();
    if(collision()){ gameOver=true; showGameOver(); }
  }
}

function move(dir){
  piece.x+=dir;
  if(collision()) piece.x-=dir;
}

function rotate(){
  const rotated=piece.shape[0].map((_,i)=>piece.shape.map(row=>row[i]).reverse());
  const test={...piece,shape:rotated};
  if(!collision(test)) piece.shape=rotated;
}

function lockPiece(){
  piece.shape.forEach((row,r)=>{
    row.forEach((val,c)=>{
      if(val){
        const y=piece.y+r, x=piece.x+c;
        if(y>=0 && y<ROWS && x>=0&&x<COLS) board[y][x]=piece.color;
      }
    });
  });
  clearLines();
}

function clearLines(){
  let linesCleared=0;
  for(let r=ROWS-1;r>=0;r--){
    if(board[r].every(c=>c!=="black")){
      board.splice(r,1);
      board.unshift(Array(COLS).fill("black"));
      linesCleared++; r++;
    }
  }
  if(linesCleared>0){
    const pts=[0,40,100,300,1200];
    score+=pts[linesCleared]*(level+1);
    lines+=linesCleared;
    level=Math.floor(lines/10);
    dropInterval=Math.max(100,1000-(level*50));
  }
}

function reset(){
  board = Array.from({length:ROWS},()=>Array(COLS).fill("black"));
  score=0; lines=0; level=0;
  piece=randomPiece();
  nextPiece=randomPiece();
  startTime=Date.now();
  gameOver=false; paused=false;
  dropCounter=0; dropInterval=1000;
  hideGameOver();
}

function updateTime(){
  const t=Math.floor((Date.now()-startTime)/1000);
  timeEl.textContent=`${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`;
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawBoard();
  drawPiece(piece);
  drawNext();
  if(paused){
    ctx.fillStyle="rgba(0,0,0,0.6)";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="#2778af";
    ctx.font="700 32px Orbitron";
    ctx.textAlign="center";
    ctx.fillText("PAUSED",canvas.width/2,canvas.height/2);
  }
  scoreEl.textContent=score.toString().padStart(6,"0");
  linesEl.textContent=lines;
  levelEl.textContent=level;
}

function showGameOver(){
  gameOverScreen.style.display="flex";
  saveScoreToRanking(score);
}

function hideGameOver(){
  gameOverScreen.style.display="none";
}

document.addEventListener("keydown", e=>{
  if(gameOver && e.key.toLowerCase()==="r"){ reset(); return; }
  if(e.key.toLowerCase()==="p"){ paused=!paused; return; }
  if(paused||gameOver) return;
  if(e.key==="ArrowLeft") move(-1);
  if(e.key==="ArrowRight") move(1);
  if(e.key==="ArrowDown") moveDown();
  if(e.code==="Space"||e.code==="KeyZ") rotate();
});

// ====== RANKING ======
function saveScoreToRanking(finalScore){
  let name = (nomeInput.value.trim()) || prompt("Digite seu nome:") || "Jogador";
  let ranking=JSON.parse(localStorage.getItem("trontrisRanking"))||[];
  ranking.push({name,score:finalScore});
  ranking.sort((a,b)=>b.score-a.score);
  ranking=ranking.slice(0,10);
  localStorage.setItem("trontrisRanking",JSON.stringify(ranking));
}

function renderRanking(){
  const list=document.getElementById("ranking-list");
  list.innerHTML="";
  (JSON.parse(localStorage.getItem("trontrisRanking"))||[])
  .forEach((player,i)=>{
    const li=document.createElement("li");
    li.textContent=`${i+1}. ${player.name} — ${player.score}`;
    list.appendChild(li);
  });
}

// ====== LOOP ======
let lastTime=0;
function update(time=0){
  const delta=time-lastTime;
  lastTime=time;
  if(!paused && !gameOver){
    dropCounter+=delta;
    if(dropCounter>dropInterval){
      moveDown();
      dropCounter=0;
    }
    updateTime();
  }
  draw();
  requestAnimationFrame(update);
}

// ====== BOTÕES ======
playBtn.addEventListener("click", async ()=>{
  if(nomeInput.value.trim()===""){
    alert("⚠️ Digite seu nome!");
    nomeInput.focus();
    return;
  }
  localStorage.setItem("trontrisPlayerName",nomeInput.value.trim());
  reset();
  showScreen("game");
  if(musicOn) try { await tryPlayMusic(); } catch(e){}
});

controlsBtn?.addEventListener("click",()=>showScreen("controls"));
controlsBtn2?.addEventListener("click",()=>showScreen("controls"));
controlsBack?.addEventListener("click",()=>returnFromControls());
settingsBtn?.addEventListener("click",openSettings);
settingsBtn2?.addEventListener("click",openSettings);
settingsClose?.addEventListener("click",closeSettings);
exitBtn?.addEventListener("click",()=>showScreen("menu"));
rankingBtn?.addEventListener("click",()=>showScreen("ranking"));
rankingBack?.addEventListener("click",()=>showScreen("menu"));

settingsPopup?.addEventListener("click",e=>{
  if(e.target===settingsPopup) closeSettings();
});

// ====== INICIAR ======
(function init(){
  const savedName=localStorage.getItem("trontrisPlayerName");
  if(savedName) nomeInput.value=savedName;
  piece=randomPiece();
  nextPiece=randomPiece();
  updateMusicButtonLabel();
  unlockAudioOnFirstGesture();
  renderRanking();
  requestAnimationFrame(update);
})();
