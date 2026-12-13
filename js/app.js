const envelope = document.getElementById("envelope");
const openBtn = document.getElementById("open-btn");
const closeBtn = document.getElementById("close-btn");
const letter = document.getElementById("letter");
const canvas = document.getElementById("confetti");
const music = document.getElementById("music");
const musicBtn = document.getElementById("music-btn");

const ENVELOPE_ANIMATION_MS = 1100;
let isOpen = false;

/* ---------- Music ---------- */
// iOS ignores audio.volume, so there the song simply plays at device volume.
const MUSIC_VOLUME = 0.35;
const FADE_MS = 3000;
let fadeId = null;

function fadeMusic(target, onDone) {
    cancelAnimationFrame(fadeId);
    const from = music.volume;
    const start = performance.now();

    const step = (now) => {
        const t = Math.min((now - start) / FADE_MS, 1);
        music.volume = from + (target - from) * t;
        if (t < 1) fadeId = requestAnimationFrame(step);
        else onDone?.();
    };
    fadeId = requestAnimationFrame(step);
}

function setMusicState(isPlaying) {
    musicBtn.classList.toggle("is-playing", isPlaying);
    musicBtn.setAttribute("aria-pressed", String(isPlaying));
    musicBtn.setAttribute("aria-label", isPlaying ? "Pause music" : "Play music");
}

// Must be called directly inside a tap/click handler, or mobile browsers block it.
function playMusic() {
    cancelAnimationFrame(fadeId);
    music.muted = false;
    music.volume = 0;

    music.play()
        .then(() => {
            setMusicState(true);
            fadeMusic(MUSIC_VOLUME);
        })
        .catch(() => setMusicState(false));
}

function stopMusic() {
    setMusicState(false);
    fadeMusic(0, () => music.pause());
}

function toggleMusic() {
    if (musicBtn.classList.contains("is-playing")) stopMusic();
    else playMusic();
}

/* ---------- Letter ---------- */
function openLetter() {
    if (isOpen) return;
    isOpen = true;

    envelope.classList.add("is-opening");
    document.body.classList.add("is-open");
    playMusic();

    setTimeout(() => {
        letter.classList.add("is-visible");
        letter.setAttribute("aria-hidden", "false");
        confetti.burst();
        closeBtn.focus({ preventScroll: true });
    }, ENVELOPE_ANIMATION_MS);
}

function closeLetter() {
    if (!isOpen) return;
    isOpen = false;

    letter.classList.remove("is-visible");
    letter.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-open");
    envelope.classList.remove("is-opening");
    stopMusic();
}

envelope.addEventListener("click", openLetter);
openBtn.addEventListener("click", openLetter);
closeBtn.addEventListener("click", closeLetter);
musicBtn.addEventListener("click", toggleMusic);

envelope.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLetter();
    }
});

letter.addEventListener("click", (event) => {
    if (event.target === letter) closeLetter();
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeLetter();
});

/* ---------- Confetti ---------- */
const confetti = (() => {
    const ctx = canvas.getContext("2d");
    const COLORS = ["#741012", "#a3262a", "#b8955a", "#e8d5b0", "#d9a5a5", "#efe9df"];
    const SHAPES = ["rect", "circle", "heart"];
    const GRAVITY = 0.12;
    const DRAG = 0.985;

    let particles = [];
    let frameId = null;

    const random = (min, max) => Math.random() * (max - min) + min;
    const pick = (list) => list[Math.floor(Math.random() * list.length)];

    function resize() {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = innerWidth * dpr;
        canvas.height = innerHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createParticle(x, y, angle, speed) {
        return {
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: random(6, 11),
            rotation: random(0, Math.PI * 2),
            spin: random(-0.2, 0.2),
            tilt: random(0, Math.PI * 2),
            color: pick(COLORS),
            shape: pick(SHAPES),
            life: 1,
        };
    }

    function drawHeart(size) {
        const s = size / 2;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.6);
        ctx.bezierCurveTo(-s * 1.2, -s * 0.2, -s * 0.5, -s * 1.1, 0, -s * 0.4);
        ctx.bezierCurveTo(s * 0.5, -s * 1.1, s * 1.2, -s * 0.2, 0, s * 0.6);
        ctx.fill();
    }

    function draw(p) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;

        if (p.shape === "rect") {
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.shape === "circle") {
            ctx.beginPath();
            ctx.arc(0, 0, p.size / 3, 0, Math.PI * 2);
            ctx.fill();
        } else {
            drawHeart(p.size * 1.3);
        }
        ctx.restore();
    }

    function tick() {
        ctx.clearRect(0, 0, innerWidth, innerHeight);

        particles = particles.filter((p) => p.life > 0 && p.y < innerHeight + 20);
        for (const p of particles) {
            p.vx *= DRAG;
            p.vy = p.vy * DRAG + GRAVITY;
            p.x += p.vx + Math.sin(p.tilt) * 0.6;
            p.y += p.vy;
            p.rotation += p.spin;
            p.tilt += 0.08;
            if (p.vy > 0) p.life -= 0.004;
            draw(p);
        }

        frameId = particles.length ? requestAnimationFrame(tick) : null;
    }

    function emit(x, y, count, baseAngle, spread, minSpeed, maxSpeed) {
        for (let i = 0; i < count; i++) {
            const angle = baseAngle + random(-spread, spread);
            particles.push(createParticle(x, y, angle, random(minSpeed, maxSpeed)));
        }
        if (!frameId) frameId = requestAnimationFrame(tick);
    }

    function burst() {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        const w = innerWidth;
        const h = innerHeight;
        const up = -Math.PI / 2;

        emit(w / 2, h * 0.6, 160, up, Math.PI / 4, 10, 20);
        setTimeout(() => {
            emit(0, h, 90, up + Math.PI / 5, Math.PI / 10, 14, 24);
            emit(w, h, 90, up - Math.PI / 5, Math.PI / 10, 14, 24);
        }, 350);
    }

    resize();
    window.addEventListener("resize", resize);

    return { burst };
})();
