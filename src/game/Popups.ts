import { getComputerPosition } from "./Terrain.ts"
import { getPlayerPosition } from "./Player.ts";

const FIRST_DELAY = 5;     //prvo okno po 15s
const MIN_DELAY = 20;       //nato vsakih 20–40s
const MAX_DELAY = 20;
const TRIGGER_DISTANCE = 7.5; // how close player needs to be to trigger popup?
const COLOR_CHANGE_DELAY: number[] = [0.5, 0.35, 0.25, 0.12];
const WARNING_INTERVAL = [7, 6, 5, 4]; // how long before popup warning changes 'phase'?

// Stanje
const popupElement = document.getElementById('popup');
const warningElement = document.getElementById('warning');
let open = false;
let nextIn = FIRST_DELAY;   // čez koliko sekund pride naslednje okno
let canvasRef: HTMLCanvasElement | null = null;

// Warning stuff
let warningSetoff = false;
let warningColorTimer = 0;
let warningUpdateTimer = 0;
let currentColor = 0; // 0 - red, 1 - white
const textColors = ["red", "white"];
let locked = false; // are tokens locked?
let warningPhase = 0;
let popupTimeout = false; // lost time to warning timeout?

// Allows picking up tokens? (not when waiting on popup)
export function canPickUpTokens() {
    return !locked;
}

export function isPopupTimeout() {
    return popupTimeout;
}

export function setupPopups(canvas: HTMLCanvasElement) {
    canvasRef = canvas;
}

// Pokliče se vsako sličico, ko igra teče
export function updatePopups(dt: number) {
    if (open) return;
    nextIn -= dt;
    if (nextIn <= 0) {
        if(warningElement) {
            if(!warningSetoff) {
                warningElement.style.color = "red";
                currentColor = 0;
                warningPhase = 0;
                warningColorTimer = 0;
                warningUpdateTimer = 0;
                locked = true;
                warningElement.style.font = "18px monospace";
                warningElement.textContent = "User is losing focus, consult the computer for help";
                warningElement.style.display = "flex";
                warningSetoff = true;
            }
            // Siren-like changing colors
            if(warningElement && warningColorTimer > COLOR_CHANGE_DELAY[warningPhase]) {
                warningColorTimer = 0;
                currentColor = (currentColor === 0) ? 1 : 0;
                warningElement.style.color = textColors[currentColor];
            }
            if(warningUpdateTimer > WARNING_INTERVAL[warningPhase]) {
                warningPhase += 1;
                warningUpdateTimer = 0;
                switch(warningPhase) {
                    case 1: {
                        warningElement.style.font = "20px monospace";
                        warningElement.textContent = "! User is growing frustrated !\n! Please keep them on the site !";
                        break;
                    }
                    case 2: {
                        warningElement.style.font = "22px monospace";
                        warningElement.textContent = "!! USER IS HOVERING THE X BUTTON !! \n!! GET TO THE COMPUTER NOW !!";
                        break;
                    }
                    case 3: {
                        warningElement.style.font = "28px monospace";
                        warningElement.textContent = "!!! YOUR ENTIRE BLOODLINE WILL BE PAYING FOR OUR LEGAL FEES !!!";
                        break;
                    }
                    case 4: {
                        popupTimeout = true;
                    }
                }
            }
            warningColorTimer += dt;
            warningUpdateTimer += dt;
        }
        triggerPopup();
    }
}

export function isPopupOpen() {
    return open;
}

// Za novo igro: zapri okno, odštevanje od začetka
export function resetPopups() {
    closePopup(false);
    if(warningElement) {
        warningElement.style.display = 'none';
        warningSetoff = false;
    }
    popupTimeout = false;
    warningSetoff = false;
    locked = false;
    nextIn = FIRST_DELAY;
}

// Trigger when dt <= 0, wait till the player gets close enough
function triggerPopup() {
    let [x, , z] = getPlayerPosition();
    let [cx, , cz] = getComputerPosition();
    let dist = Math.hypot(x - cx, z - cz);
    if (dist <= TRIGGER_DISTANCE) {
        showRandomPopup();
    }
}

// Odpiranje in zapiranje
function showRandomPopup() {
    // Turn off warning
    if(warningElement) {
        warningElement.style.display = 'none';
        warningSetoff = false;
    }

    const kinds = [showCookies, showTerms, showCaptcha];
    const pick = kinds[Math.floor(Math.random() * kinds.length)];
    pick();

    open = true;
    locked = false; // allow token pickups
    if (popupElement) popupElement.style.display = 'flex';
    document.exitPointerLock();          // miska
}

function closePopup(relock = true) {
    open = false;
    if (popupElement) {
        popupElement.style.display = 'none';
        popupElement.innerHTML = '';
    }
    nextIn = MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY);
    if (relock && canvasRef) canvasRef.requestPointerLock();   // nazaj v igro
}

function setContent(html: string) {
    if (popupElement) popupElement.innerHTML = `<div id="popup-card">${html}</div>`;
}

function el(id: string) {
    return document.getElementById(id) as HTMLElement;
}

//1. Piškotki
function showCookies() {
    setContent(`
        <h2>Piškotki</h2>
        <p>Ta stran uporablja piškotke za boljšo uporabniško izkušnjo
           (in za prodajo vaših podatkov oglaševalcem).</p>
        <button id="pp-accept">Sprejmi vse</button>
        <button id="pp-reject" class="popup-secondary">Zavrni</button>
        <p id="pp-msg" class="popup-msg"></p>
    `);
    el('pp-accept').onclick = () => closePopup();
    el('pp-reject').onclick = () => {
        el('pp-msg').textContent = 'Zavrnitev trenutno ni na voljo.';
    };
}

// 2. Pogoji uporab
function showTerms() {
    const legalText = 'Uporabnik se strinja, da lahko ponudnik zbira, hrani, obdeluje in deli vse osebne podatke za nedoločen čas. '.repeat(25);
    setContent(`
        <h2>Pogoji uporabe</h2>
        <div class="popup-scroll">${legalText}</div>
        <label><input type="checkbox" id="pp-check"> Prebral sem in se strinjam s pogoji</label><br>
        <button id="pp-accept" disabled>Sprejmi</button>
    `);
    const check = el('pp-check') as HTMLInputElement;
    const accept = el('pp-accept') as HTMLButtonElement;
    check.onchange = () => { accept.disabled = !check.checked; };   // gumb deluje šele s kljukico
    accept.onclick = () => closePopup();
}

//3. Captcha 
function showCaptcha() {
    const code = randomCode(5);
    setContent(`
        <h2>Ali si robot?</h2>
        <p>Prepiši kodo:</p>
        <div class="captcha-code">${code}</div>
        <input id="pp-input" type="text" maxlength="5" autocomplete="off">
        <br><button id="pp-accept">Potrdi</button>
        <p id="pp-msg" class="popup-msg"></p>
    `);
    const input = el('pp-input') as HTMLInputElement;
    const msg = el('pp-msg');
    input.focus();

    const tryCode = () => {
        if (input.value.trim().toUpperCase() === code) {
            closePopup();
        } else {
            msg.textContent = 'Napačna koda, poskusi znova.';
            input.value = '';
            input.focus();
        }
    };
    el('pp-accept').onclick = tryCode;
    input.onkeydown = (e) => { if (e.key === 'Enter') tryCode(); };
    input.oninput = () => { msg.textContent = ''; };   // napaka izgine, ko začneš tipkati
}

// Naključna koda 
function randomCode(length: number): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < length; i++) {
        s += chars[Math.floor(Math.random() * chars.length)];
    }
    return s;
}