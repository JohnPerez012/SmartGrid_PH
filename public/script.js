// Power Grid & Lightning Canvas Animation
const canvas = document.getElementById('electricity');
const ctx = canvas.getContext('2d');

// ============================================
// ADJUSTABLE SETTINGS
// ============================================
const CONFIG = {
    // Power Grid settings (desktop)
    electricitySpeed: 0.02,
    particleCount: 15,
    particleSize: 3,
    glowIntensity: 0.8,
    houseCount: 3,
    
    // Lightning settings (mobile)
    lightning: {
        strokeWidth: 0.5,
        strokeWidthVariance: 0.5,
        glowMultiplier: 4,
        branchMultiplier: 0.5,
        boltCount: 8,
        particleCount: 50,
        particleRadius: 1.5,
        particleRadiusVariance: 0.5
    },
    
    // Mobile breakpoint
    mobileBreakpoint: 480
};
// ============================================

let width, height;
let isMobile = false;

// Power Grid variables
let powerPlant, gridStation, houses = [];
let wires = [];
let gridParticles = [];

// Lightning variables
let lightnings = [];
let lightningParticles = [];

function checkMobile() {
    return window.innerWidth <= CONFIG.mobileBreakpoint;
}

function resizeCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    
    const wasMobile = isMobile;
    isMobile = checkMobile();
    
    if (isMobile) {
        initializeLightning();
    } else {
        initializePowerGrid();
    }
    
    // Reset view position when switching modes
    if (wasMobile !== isMobile) {
        const loginContainer = document.querySelector('.login-container');
        loginContainer.classList.remove('view-left', 'view-right');
        currentView = 'center';
    }
}

// ============================================
// LIGHTNING ANIMATION (Mobile)
// ============================================
class Lightning {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.targetX = Math.random() * width;
        this.targetY = Math.random() * height;
        this.life = 0;
        this.maxLife = 20 + Math.random() * 30;
        this.segments = [];
        this.generateSegments();
        this.alpha = 0.3 + Math.random() * 0.5;
        this.width = CONFIG.lightning.strokeWidth + Math.random() * CONFIG.lightning.strokeWidthVariance;
        this.hue = 180 + Math.random() * 40;
    }

    generateSegments() {
        this.segments = [];
        const dx = (this.targetX - this.x);
        const dy = (this.targetY - this.y);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.floor(dist / 20) + 5;

        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const baseX = this.x + dx * t;
            const baseY = this.y + dy * t;
            const offset = (1 - Math.abs(t - 0.5) * 2) * 50;
            this.segments.push({
                x: baseX + (Math.random() - 0.5) * offset,
                y: baseY + (Math.random() - 0.5) * offset
            });
        }
    }

    update() {
        this.life++;
        if (this.life > this.maxLife) {
            this.reset();
        }
    }

    draw() {
        const progress = this.life / this.maxLife;
        const fadeIn = Math.min(progress * 5, 1);
        const fadeOut = Math.max(1 - (progress - 0.7) / 0.3, 0);
        const currentAlpha = this.alpha * fadeIn * (progress > 0.7 ? fadeOut : 1);

        if (this.segments.length < 2) return;

        // Main bolt
        ctx.beginPath();
        ctx.moveTo(this.segments[0].x, this.segments[0].y);
        for (let i = 1; i < this.segments.length; i++) {
            ctx.lineTo(this.segments[i].x, this.segments[i].y);
        }
        ctx.strokeStyle = `hsla(${this.hue}, 100%, 70%, ${currentAlpha})`;
        ctx.lineWidth = this.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Glow effect
        ctx.beginPath();
        ctx.moveTo(this.segments[0].x, this.segments[0].y);
        for (let i = 1; i < this.segments.length; i++) {
            ctx.lineTo(this.segments[i].x, this.segments[i].y);
        }
        ctx.strokeStyle = `hsla(${this.hue}, 100%, 80%, ${currentAlpha * 0.3})`;
        ctx.lineWidth = this.width * CONFIG.lightning.glowMultiplier;
        ctx.stroke();

        // Branches
        if (Math.random() < 0.3) {
            const branchIndex = Math.floor(Math.random() * (this.segments.length - 1));
            const branch = this.segments[branchIndex];
            const branchLength = 30 + Math.random() * 50;
            const angle = Math.random() * Math.PI * 2;

            ctx.beginPath();
            ctx.moveTo(branch.x, branch.y);
            let bx = branch.x;
            let by = branch.y;
            for (let i = 0; i < 3; i++) {
                bx += Math.cos(angle + (Math.random() - 0.5)) * branchLength / 3;
                by += Math.sin(angle + (Math.random() - 0.5)) * branchLength / 3;
                ctx.lineTo(bx, by);
            }
            ctx.strokeStyle = `hsla(${this.hue}, 100%, 70%, ${currentAlpha * 0.5})`;
            ctx.lineWidth = this.width * CONFIG.lightning.branchMultiplier;
            ctx.stroke();
        }
    }
}

class LightningParticle {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.vx = (Math.random() - 0.5) * 0.5;
        this.vy = (Math.random() - 0.5) * 0.5;
        this.radius = Math.random() * CONFIG.lightning.particleRadiusVariance + CONFIG.lightning.particleRadius;
        this.alpha = Math.random() * 0.5 + 0.2;
        this.hue = 180 + Math.random() * 40;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;

        if (this.x < 0 || this.x > width) this.vx *= -1;
        if (this.y < 0 || this.y > height) this.vy *= -1;

        this.alpha += (Math.random() - 0.5) * 0.05;
        this.alpha = Math.max(0.1, Math.min(0.7, this.alpha));
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${this.hue}, 100%, 70%, ${this.alpha})`;
        ctx.fill();

        // Glow
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 3, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${this.hue}, 100%, 70%, ${this.alpha * 0.2})`;
        ctx.fill();
    }
}

function initializeLightning() {
    lightnings = Array.from({ length: CONFIG.lightning.boltCount }, () => new Lightning());
    lightningParticles = Array.from({ length: CONFIG.lightning.particleCount }, () => new LightningParticle());
}

function animateLightning() {
    ctx.fillStyle = 'rgba(10, 10, 26, 0.15)';
    ctx.fillRect(0, 0, width, height);

    lightningParticles.forEach(p => {
        p.update();
        p.draw();
    });

    lightnings.forEach(l => {
        l.update();
        l.draw();
    });

    if (Math.random() < 0.02) {
        ctx.fillStyle = 'rgba(100, 180, 255, 0.03)';
        ctx.fillRect(0, 0, width, height);
    }
}

// ============================================
// POWER GRID ANIMATION (Desktop)
// ============================================
function initializePowerGrid() {
    const groundY = height * 0.75;
    const margin = width * 0.08;
    
    powerPlant = {
        x: margin + width * 0.08,
        y: groundY,
        width: width * 0.12,
        height: height * 0.25
    };
    
    gridStation = {
        x: width * 0.45,
        y: groundY,
        width: width * 0.1,
        height: height * 0.15
    };
    
    houses = [];
    const houseAreaStart = width * 0.62;
    const houseAreaWidth = width * 0.32;
    const houseSpacing = houseAreaWidth / CONFIG.houseCount;
    
    for (let i = 0; i < CONFIG.houseCount; i++) {
        houses.push({
            x: houseAreaStart + i * houseSpacing + houseSpacing * 0.3,
            y: groundY,
            width: width * 0.07,
            height: height * 0.12,
            lit: true,
            flickerTimer: Math.random() * 100
        });
    }
    
    createWires(groundY);
    createGridParticles();
}

function createWires(groundY) {
    wires = [];
    
    const plantOutX = powerPlant.x + powerPlant.width * 0.8;
    const plantOutY = groundY - powerPlant.height * 0.6;
    const gridInX = gridStation.x;
    const gridInY = groundY - gridStation.height * 0.5;
    
    const towerCount = 3;
    const towerPoints = [{x: plantOutX, y: plantOutY}];
    
    for (let i = 1; i <= towerCount; i++) {
        const t = i / (towerCount + 1);
        const x = plantOutX + (gridInX - plantOutX) * t;
        const y = groundY - height * 0.2 - Math.sin(t * Math.PI) * height * 0.05;
        towerPoints.push({x, y, isTower: true});
    }
    towerPoints.push({x: gridInX, y: gridInY});
    
    wires.push({
        points: towerPoints,
        type: 'transmission',
        thickness: 3
    });
    
    const gridOutX = gridStation.x + gridStation.width;
    const gridOutY = groundY - gridStation.height * 0.4;
    
    houses.forEach((house, i) => {
        const houseInX = house.x;
        const houseInY = house.y - house.height * 0.7;
        const midX = (gridOutX + houseInX) / 2;
        const midY = groundY - height * 0.12 - i * height * 0.02;
        
        wires.push({
            points: [
                {x: gridOutX, y: gridOutY},
                {x: midX, y: midY},
                {x: houseInX, y: houseInY}
            ],
            type: 'distribution',
            thickness: 2,
            houseIndex: i
        });
    });
}

function createGridParticles() {
    gridParticles = [];
    
    wires.forEach((wire, wireIndex) => {
        const count = wire.type === 'transmission' ? CONFIG.particleCount * 2 : CONFIG.particleCount;
        for (let i = 0; i < count; i++) {
            gridParticles.push({
                wireIndex,
                progress: i / count,
                speed: CONFIG.electricitySpeed * (0.8 + Math.random() * 0.4),
                size: CONFIG.particleSize * (0.7 + Math.random() * 0.6)
            });
        }
    });
}

function getPointOnWire(wire, t) {
    const points = wire.points;
    if (points.length === 2) {
        return {
            x: points[0].x + (points[1].x - points[0].x) * t,
            y: points[0].y + (points[1].y - points[0].y) * t
        };
    }
    
    if (points.length === 3) {
        const t1 = 1 - t;
        return {
            x: t1 * t1 * points[0].x + 2 * t1 * t * points[1].x + t * t * points[2].x,
            y: t1 * t1 * points[0].y + 2 * t1 * t * points[1].y + t * t * points[2].y
        };
    }
    
    const segmentCount = points.length - 1;
    const segment = Math.min(Math.floor(t * segmentCount), segmentCount - 1);
    const segmentT = (t * segmentCount) - segment;
    
    const p1 = points[segment];
    const p2 = points[segment + 1];
    const sag = Math.sin(segmentT * Math.PI) * 15;
    
    return {
        x: p1.x + (p2.x - p1.x) * segmentT,
        y: p1.y + (p2.y - p1.y) * segmentT + sag
    };
}

function drawPowerPlant() {
    const p = powerPlant;
    const baseY = p.y;
    
    ctx.fillStyle = '#1a2a4a';
    ctx.fillRect(p.x, baseY - p.height * 0.6, p.width * 0.7, p.height * 0.6);
    
    ctx.fillStyle = 'rgba(79, 172, 254, 0.6)';
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            const wx = p.x + p.width * 0.1 + col * p.width * 0.18;
            const wy = baseY - p.height * 0.55 + row * p.height * 0.15;
            ctx.fillRect(wx, wy, p.width * 0.12, p.height * 0.08);
        }
    }
    
    const stackWidth = p.width * 0.12;
    ctx.fillStyle = '#2a3a5a';
    ctx.fillRect(p.x + p.width * 0.15, baseY - p.height, stackWidth, p.height * 0.4);
    ctx.fillRect(p.x + p.width * 0.45, baseY - p.height * 0.9, stackWidth, p.height * 0.3);
    
    ctx.fillStyle = '#c44';
    ctx.fillRect(p.x + p.width * 0.15, baseY - p.height * 0.95, stackWidth, p.height * 0.05);
    ctx.fillRect(p.x + p.width * 0.15, baseY - p.height * 0.75, stackWidth, p.height * 0.05);
    
    const gradient = ctx.createRadialGradient(
        p.x + p.width * 0.5, baseY - p.height * 0.3, 0,
        p.x + p.width * 0.5, baseY - p.height * 0.3, p.width * 0.4
    );
    gradient.addColorStop(0, 'rgba(79, 172, 254, 0.4)');
    gradient.addColorStop(1, 'rgba(79, 172, 254, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(p.x, baseY - p.height * 0.6, p.width * 0.7, p.height * 0.6);
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = `${Math.max(10, width * 0.01)}px Arial`;
    ctx.textAlign = 'center';
    ctx.fillText('POWER PLANT', p.x + p.width * 0.35, baseY + 20);
}

function drawTowers() {
    if (!wires[0]) return;
    wires[0].points.forEach(point => {
        if (point.isTower) {
            drawTower(point.x, powerPlant.y, point.y);
        }
    });
}

function drawTower(x, groundY, topY) {
    const towerHeight = groundY - topY;
    const baseWidth = towerHeight * 0.4;
    const topWidth = towerHeight * 0.15;
    
    ctx.strokeStyle = '#3a4a6a';
    ctx.lineWidth = 2;
    
    ctx.beginPath();
    ctx.moveTo(x - baseWidth / 2, groundY);
    ctx.lineTo(x - topWidth / 2, topY);
    ctx.moveTo(x + baseWidth / 2, groundY);
    ctx.lineTo(x + topWidth / 2, topY);
    ctx.stroke();
    
    const beamCount = 4;
    for (let i = 1; i <= beamCount; i++) {
        const t = i / (beamCount + 1);
        const y = groundY - towerHeight * t;
        const w = baseWidth / 2 - (baseWidth - topWidth) / 2 * t;
        ctx.beginPath();
        ctx.moveTo(x - w, y);
        ctx.lineTo(x + w, y);
        ctx.stroke();
    }
    
    ctx.beginPath();
    ctx.moveTo(x - topWidth, topY);
    ctx.lineTo(x + topWidth, topY);
    ctx.stroke();
}

function drawGridStation() {
    const g = gridStation;
    const baseY = g.y;
    
    ctx.fillStyle = '#1a2a4a';
    ctx.fillRect(g.x, baseY - g.height, g.width, g.height);
    
    ctx.fillStyle = '#2a3a5a';
    ctx.fillRect(g.x + g.width * 0.1, baseY - g.height * 0.7, g.width * 0.25, g.height * 0.4);
    ctx.fillRect(g.x + g.width * 0.45, baseY - g.height * 0.7, g.width * 0.25, g.height * 0.4);
    
    const time = Date.now() * 0.003;
    ctx.fillStyle = `rgba(79, 172, 254, ${0.5 + Math.sin(time) * 0.3})`;
    ctx.beginPath();
    ctx.arc(g.x + g.width * 0.22, baseY - g.height * 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(g.x + g.width * 0.57, baseY - g.height * 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = '#3a4a6a';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
        const fx = g.x - g.width * 0.1 + i * g.width * 0.2;
        ctx.beginPath();
        ctx.moveTo(fx, baseY);
        ctx.lineTo(fx, baseY - g.height * 0.3);
        ctx.stroke();
    }
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = `${Math.max(10, width * 0.01)}px Arial`;
    ctx.textAlign = 'center';
    ctx.fillText('GRID', g.x + g.width * 0.5, baseY + 20);
}

function drawHouse(house) {
    const h = house;
    const baseY = h.y;
    
    ctx.fillStyle = '#1a2535';
    ctx.fillRect(h.x, baseY - h.height * 0.6, h.width, h.height * 0.6);
    
    ctx.fillStyle = '#2a3545';
    ctx.beginPath();
    ctx.moveTo(h.x - h.width * 0.1, baseY - h.height * 0.6);
    ctx.lineTo(h.x + h.width * 0.5, baseY - h.height);
    ctx.lineTo(h.x + h.width * 1.1, baseY - h.height * 0.6);
    ctx.closePath();
    ctx.fill();
    
    house.flickerTimer += 0.05;
    const flicker = 0.7 + Math.sin(house.flickerTimer) * 0.1 + Math.sin(house.flickerTimer * 3.7) * 0.05;
    
    const windowGlow = ctx.createRadialGradient(
        h.x + h.width * 0.5, baseY - h.height * 0.35, 0,
        h.x + h.width * 0.5, baseY - h.height * 0.35, h.width * 0.8
    );
    windowGlow.addColorStop(0, `rgba(255, 230, 150, ${0.3 * flicker})`);
    windowGlow.addColorStop(1, 'rgba(255, 230, 150, 0)');
    ctx.fillStyle = windowGlow;
    ctx.fillRect(h.x - h.width * 0.3, baseY - h.height, h.width * 1.6, h.height);
    
    ctx.fillStyle = `rgba(255, 230, 150, ${0.8 * flicker})`;
    ctx.fillRect(h.x + h.width * 0.15, baseY - h.height * 0.5, h.width * 0.25, h.height * 0.2);
    ctx.fillRect(h.x + h.width * 0.55, baseY - h.height * 0.5, h.width * 0.25, h.height * 0.2);
    
    ctx.fillStyle = '#0a1525';
    ctx.fillRect(h.x + h.width * 0.35, baseY - h.height * 0.35, h.width * 0.25, h.height * 0.35);
}

function drawWires() {
    wires.forEach(wire => {
        ctx.strokeStyle = '#3a5a7a';
        ctx.lineWidth = wire.thickness;
        ctx.lineCap = 'round';
        
        ctx.beginPath();
        
        if (wire.points.length === 3) {
            ctx.moveTo(wire.points[0].x, wire.points[0].y);
            ctx.quadraticCurveTo(wire.points[1].x, wire.points[1].y, wire.points[2].x, wire.points[2].y);
        } else {
            ctx.moveTo(wire.points[0].x, wire.points[0].y);
            for (let t = 0.02; t <= 1; t += 0.02) {
                const point = getPointOnWire(wire, t);
                ctx.lineTo(point.x, point.y);
            }
        }
        ctx.stroke();
    });
}

function drawGridParticles() {
    gridParticles.forEach(particle => {
        particle.progress += particle.speed;
        if (particle.progress > 1) particle.progress -= 1;
        
        const wire = wires[particle.wireIndex];
        if (!wire) return;
        const pos = getPointOnWire(wire, particle.progress);
        
        const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, particle.size * 3);
        gradient.addColorStop(0, `rgba(79, 172, 254, ${CONFIG.glowIntensity})`);
        gradient.addColorStop(0.5, `rgba(0, 242, 254, ${CONFIG.glowIntensity * 0.5})`);
        gradient.addColorStop(1, 'rgba(79, 172, 254, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, particle.size * 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, particle.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawGround() {
    const groundY = height * 0.75;
    
    ctx.strokeStyle = '#2a3a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();
    
    const groundGradient = ctx.createLinearGradient(0, groundY, 0, height);
    groundGradient.addColorStop(0, 'rgba(20, 30, 50, 0.5)');
    groundGradient.addColorStop(1, 'rgba(10, 15, 25, 0.8)');
    ctx.fillStyle = groundGradient;
    ctx.fillRect(0, groundY, width, height - groundY);
}

function animatePowerGrid() {
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, width, height);
    
    drawGround();
    drawWires();
    drawTowers();
    drawPowerPlant();
    drawGridStation();
    houses.forEach(house => drawHouse(house));
    drawGridParticles();
}

// ============================================
// MAIN ANIMATION LOOP
// ============================================
function animate() {
    if (isMobile) {
        animateLightning();
    } else {
        animatePowerGrid();
    }
    
    requestAnimationFrame(animate);
}

// Initialize
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
animate();

// Navigation arrows - shift view left/right
const loginContainer = document.querySelector('.login-container');
const navLeft = document.querySelector('.nav-arrow-left');
const navRight = document.querySelector('.nav-arrow-right');
let currentView = 'center';

navLeft.addEventListener('click', () => {
    if (isMobile) return;
    if (currentView === 'left') {
        loginContainer.classList.remove('view-left');
        currentView = 'center';
    } else if (currentView === 'center') {
        loginContainer.classList.add('view-right');
        currentView = 'right';
    }
});

navRight.addEventListener('click', () => {
    if (isMobile) return;
    if (currentView === 'right') {
        loginContainer.classList.remove('view-right');
        currentView = 'center';
    } else if (currentView === 'center') {
        loginContainer.classList.add('view-left');
        currentView = 'left';
    }
});