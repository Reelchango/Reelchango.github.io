// ===== 1. Find the parts of the page we want to control =====
// Each name in quotes matches an id="..." in index.html.
const find = id => document.getElementById(id);

const hourHand   = find('hour-hand');
const minuteHand = find('minute-hand');
const secondHand = find('second-hand');
const message    = find('message');
const playButton = find('play');

let scriptsOn = true;   // the "Turn JavaScript off" switch changes this

// Rotate a hand around the center of the dial (x=0, y=0).
function turn(hand, degrees) {
  hand.setAttribute('transform', `rotate(${degrees})`);
}


// ===== Draw the dots =====
// Placing 50-odd dots by hand would be slow, so a loop does it.
// distance is how far from the center, size is the radius.
function addDot(minute, distance, size, className) {
  const a = minute * 6 * Math.PI / 180;   // 6 degrees a minute, in radians
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('cx', distance * Math.sin(a));
  dot.setAttribute('cy', -distance * Math.cos(a));
  dot.setAttribute('r', size);
  dot.setAttribute('class', className);
  find('dots').append(dot);
}

for (let minute = 1; minute < 60; minute++) {
  const onTheHour  = minute % 5 === 0;
  const nearNumber = [14, 15, 16, 29, 30, 31, 44, 45, 46].includes(minute);

  if (!nearNumber) addDot(minute, 202, onTheHour ? 8.5 : 4, 'bezel-dot');
  if (onTheHour)   addDot(minute, 151, 13, 'lume');
}


// ===== 2. The clock =====
function showTime() {
  if (!scriptsOn) return;

  const now     = new Date();
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
  const minutes = now.getMinutes() + seconds / 60;
  const hours   = now.getHours() % 12 + minutes / 60;

  turn(hourHand, hours * 30);      // 360 degrees / 12 hours   = 30
  turn(minuteHand, minutes * 6);   // 360 degrees / 60 minutes = 6

  // The game borrows the second hand, so leave it alone during a game.
  if (!playing && Date.now() > holdUntil) {
    turn(secondHand, seconds * 6);
    find('target').style.display = 'none';
  }
}


// ===== 3. The game =====
const HIT_ZONE    = 12;    // how many degrees off still counts. Bigger = easier
const START_SPEED = 200;   // degrees per second
const SPEED_UP    = 1.15;  // each hit makes the hand 15% faster

let playing   = false;
let angle     = 0;         // where the hand is. 0 is twelve o'clock
let speed     = START_SPEED;
let streak    = 0;
let lastFrame = 0;
let holdUntil = 0;         // after a miss, freeze the hand until this time

// The browser can remember small things between visits.
// It can also refuse to, so try/catch keeps the page working either way.
let best = 0;
try { best = Number(localStorage.getItem('best-streak')) || 0; } catch {}
find('best').textContent = best;

function press() {
  if (!scriptsOn) return;
  if (playing) checkHit(); else startGame();
}

function startGame() {
  playing = true;
  streak = 0;
  speed = START_SPEED;
  angle = 180;
  playButton.textContent = 'Stop';
  find('target').style.display = 'inline';   // show the orange zone
  message.textContent = 'Press Stop when the hand is in the orange zone.';
  lastFrame = performance.now();
  requestAnimationFrame(moveHand);
}

// The browser calls this about 60 times a second while you play.
function moveHand(now) {
  if (!playing || !scriptsOn) return;
  const secondsPassed = Math.max(0, now - lastFrame) / 1000;
  lastFrame = now;
  angle = (angle + speed * secondsPassed) % 360;
  turn(secondHand, angle);
  requestAnimationFrame(moveHand);
}

function checkHit() {
  const off = Math.min(angle, 360 - angle);   // distance from twelve, either side

  if (off <= HIT_ZONE) {
    streak = streak + 1;
    speed = speed * SPEED_UP;
    angle = 180;                              // send the hand back to six
    message.textContent = `Hit, ${off.toFixed(1)}° off. That's ${streak} in a row.`;
    if (streak > best) {
      best = streak;
      find('best').textContent = best;
      try { localStorage.setItem('best-streak', best); } catch {}
    }
  } else {
    playing = false;
    holdUntil = Date.now() + 2500;
    playButton.textContent = 'Try again';
    message.textContent = `Missed by ${Math.round(off)}°. Your streak was ${streak}.`;
  }
}

// React the moment the button goes down, because timing matters here.
playButton.addEventListener('pointerdown', press);
// Keyboard presses arrive as clicks with detail 0.
playButton.addEventListener('click', event => { if (event.detail === 0) press(); });


// ===== 4. The switches in "This page is three files" =====
for (const swatch of document.querySelectorAll('.swatches button')) {
  swatch.addEventListener('click', () => {
    const color = swatch.dataset.color;
    document.documentElement.style.setProperty('--dial', color);
    find('dial-code').textContent = color;
  });
}

const cssSwitch = find('css-switch');
cssSwitch.addEventListener('click', () => {
  const sheet = find('styles');
  sheet.disabled = !sheet.disabled;
  cssSwitch.textContent = sheet.disabled ? 'Turn CSS back on' : 'Turn CSS off';
  cssSwitch.scrollIntoView({ block: 'center', behavior: 'instant' });
});

// This doesn't really unload the file (then the switch would die too).
// It tells the clock and the game to stop doing anything.
const jsSwitch = find('js-switch');
jsSwitch.addEventListener('click', () => {
  scriptsOn = !scriptsOn;
  jsSwitch.textContent = scriptsOn ? 'Turn JavaScript off' : 'Turn JavaScript back on';
  find('js-note').textContent = scriptsOn
    ? 'Then scroll up and look at the watch.'
    : 'The watch has stopped and the game button does nothing.';
  if (scriptsOn && playing) {
    lastFrame = performance.now();
    requestAnimationFrame(moveHand);
  }
});


// ===== 5. Start the clock =====
// Six small steps a second, like many mechanical watches.
// People who prefer less movement get one step a second.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
setInterval(showTime, calm ? 1000 : 1000 / 6);
showTime();
