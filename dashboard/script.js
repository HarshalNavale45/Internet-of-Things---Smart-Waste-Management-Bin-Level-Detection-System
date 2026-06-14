// JavaScript Controller for Smart Waste Management System Dashboard & Simulator

// ==========================================
// 1. DATA STRUCTURES & CONFIG
// ==========================================

const INTERVIEW_QUESTIONS = [
    {
        q: "Explain the working principle of your Smart Waste Management system.",
        a: "The system uses an HC-SR04 ultrasonic sensor positioned at the top of the bin. It triggers periodic ultrasonic sound waves downward. The sound bounces off the waste and returns to the sensor receiver. The time difference determines the empty space distance. The ESP32 calculates the fill percentage based on total bin height and displays it locally on an I2C LCD and LEDs, while uploading telemetry via Wi-Fi to a cloud dashboard."
    },
    {
        q: "Why did you choose the ESP32 over the popular Arduino Uno board?",
        a: "The ESP32 features a built-in Wi-Fi and Bluetooth module, eliminating the need for expensive external shields. It also features a dual-core Xtensa processor running at 240MHz, 520KB SRAM, and advanced deep sleep modes (consuming only ~10µA), which are crucial for low-power remote IoT nodes."
    },
    {
        q: "How does the HC-SR04 ultrasonic sensor compute distance mathematically?",
        a: "The sensor transmitter emits 8 bursts of 40kHz sonic waves. It measures the duration (t) in microseconds for the wave to bounce off an object and return to the receiver. Using the speed of sound in air (343 m/s = 0.0343 cm/µs), the distance is calculated as: Distance = (Duration * 0.0343) / 2."
    },
    {
        q: "What is a logic level shifter, and why is it required on the Echo connection?",
        a: "The HC-SR04 sensor operates on 5V and outputs a 5V logic signal on its Echo pin. However, the ESP32 GPIO pins operate on 3.3V logic and are not 5V tolerant. Connecting them directly can damage the ESP32. A resistor divider (1kΩ and 2kΩ) or level shifter chip steps down the 5V Echo output to a safe 3.3V."
    },
    {
        q: "How would you design this system to operate on batteries for multiple years?",
        a: "By using the ESP32's Deep Sleep features. Instead of running continuously, the ESP32 would wake up (via an internal RTC timer) once every hour, power up the sensor, take a reading, connect to Wi-Fi to upload the data, and immediately go back to sleep. This reduces the average current draw from ~100mA to under 20µA, enabling years of operation on a single cell."
    },
    {
        q: "Explain the purpose of using I2C communications for the LCD display.",
        a: "A standard parallel 16x2 LCD requires 10 to 12 GPIO pins of a microcontroller. By using an I2C backpack interface card (based on PCF8574), we compress the interface to only 2 pins (SDA and SCL) plus power pins. This saves valuable GPIO pins on the microcontroller for other sensors and actuators."
    },
    {
        q: "What are ThingSpeak and Blynk, and how does ESP32 publish data to them?",
        a: "ThingSpeak is an open-source IoT analytics platform that receives telemetry and plots data on cloud-hosted dashboards via HTTP POST/GET requests. Blynk is an IoT application builder that lets developers link virtual pins on mobile apps to physical pins on the microcontroller via direct TCP sockets or secure web requests."
    },
    {
        q: "How does the system handle 'false alerts' due to temporary sensor blocking?",
        a: "In production firmware, we implement software filtering. Instead of triggering an alarm on a single measurement, we take a moving average of 5-10 readings. Additionally, we can filter out outlier readings (e.g., if a piece of garbage floats briefly past the sensor) using software debounce filters."
    },
    {
        q: "How can you extend this system to find the optimal route for garbage trucks?",
        a: "By feeding the fill level data of all smart bins in a municipality into a routing API (like Google Maps Distance Matrix). Using a Vehicle Routing Problem (VRP) optimization algorithm (e.g., Genetic Algorithms), the system can calculate the shortest path that passes only through bins that are over 80% full."
    },
    {
        q: "What security measures should be taken before deploying these smart bins in public?",
        a: "We must implement HTTPS for all cloud communication to prevent eavesdropping and data manipulation. Wi-Fi credentials should be securely stored in ESP32 non-volatile preferences memory rather than hardcoded in plaintext. Furthermore, physical access to the ESP32 USB port should be enclosed to prevent tampering."
    }
];

// Reference references
const TOTAL_HEIGHT = 50.0; // cm
const EMPTY_HEIGHT = 45.0; // cm
const FULL_HEIGHT = 5.0;   // cm

let isSimActive = false;
let simInterval = null;
let blinkInterval = null;
let currentCardIndex = 0;
let audioCtx = null; // Web Audio API Context
let activeOscillator = null;

// Mock Ledger Logs
let logDataList = [];

// Chart object
let trendChart = null;

// ==========================================
// 2. DOM INITIALIZATION
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    initChart();
    setupEventListeners();
    
    // Inject some initial historical rows from our simulation run
    prefillLedgerTable();
});

// ==========================================
// 3. EVENT LISTENERS
// ==========================================

function setupEventListeners() {
    // Smooth scroll button
    document.getElementById("btnScrollToSim").addEventListener("click", () => {
        document.getElementById("simulationContainer").scrollIntoView({ behavior: 'smooth' });
    });

    // Play button
    const btnPlay = document.getElementById("btnPlaySimulation");
    btnPlay.addEventListener("click", () => {
        toggleSimulation();
    });

    // Slider inputs
    const slider = document.getElementById("sliderWasteHeight");
    slider.addEventListener("input", (e) => {
        if (isSimActive) {
            processMeasurement(parseFloat(e.target.value));
        }
    });

    // Quick Action buttons
    document.getElementById("btnTriggerDump").addEventListener("click", () => {
        setSliderValue(FULL_HEIGHT);
    });
    
    document.getElementById("btnTriggerClear").addEventListener("click", () => {
        setSliderValue(EMPTY_HEIGHT);
    });

    // Data Exporters
    document.getElementById("btnDownloadCSV").addEventListener("click", downloadCSV);
    document.getElementById("btnPrintReport").addEventListener("click", () => window.print());
}

// ==========================================
// 4. CORE SIMULATION LOGIC
// ==========================================

function toggleSimulation() {
    const btnPlay = document.getElementById("btnPlaySimulation");
    const statusDot = document.getElementById("simStatusDot");
    
    isSimActive = !isSimActive;
    
    if (isSimActive) {
        btnPlay.innerHTML = '<i class="fa-solid fa-stop"></i> Stop Sim';
        btnPlay.classList.add("active");
        statusDot.classList.add("active");
        
        writeConsoleLine("[SYSTEM]: Simulation loop running. ESP32 powered up. Wi-Fi connected.", "system");
        
        // Start Web Audio context if not active
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        // Initial measurement read
        const currentVal = parseFloat(document.getElementById("sliderWasteHeight").value);
        processMeasurement(currentVal);
        
        // Pulse waves trigger interval
        simInterval = setInterval(() => {
            triggerSonicWaves();
            // Introduce tiny random fluctuation to mimic analog noise
            const noiseSlider = document.getElementById("sliderWasteHeight");
            let noiseVal = parseFloat(noiseSlider.value) + (Math.random() * 0.4 - 0.2);
            noiseVal = Math.max(5.0, Math.min(noiseVal, 45.0));
            processMeasurement(noiseVal);
        }, 3000);
        
    } else {
        btnPlay.innerHTML = '<i class="fa-solid fa-play"></i> Start Sim';
        btnPlay.classList.remove("active");
        statusDot.classList.remove("active");
        
        clearInterval(simInterval);
        clearInterval(blinkInterval);
        stopBuzzerTone();
        
        // Reset LCD display lines
        document.getElementById("lcdLine1").textContent = "SIMULATION HALTED";
        document.getElementById("lcdLine2").textContent = "SYSTEM STANDBY";
        document.getElementById("lcdBacklight").setAttribute("opacity", "0.2");
        
        writeConsoleLine("[SYSTEM]: ESP32 entered standby shutdown. Sensors offline.", "warn");
    }
}

function triggerSonicWaves() {
    // Animate expanding waves on SVG transducers
    const pulse1 = document.getElementById("pulseT1");
    const pulse2 = document.getElementById("pulseT2");
    
    // Animate echo trigger lines
    const wireTrig = document.getElementById("wireTrig");
    const wireEcho = document.getElementById("wireEcho");
    
    wireTrig.setAttribute("stroke", "#f59e0b");
    wireEcho.setAttribute("stroke", "#10b981");
    
    pulse1.setAttribute("opacity", "0.8");
    pulse1.setAttribute("r", "40");
    pulse2.setAttribute("opacity", "0.6");
    pulse2.setAttribute("r", "50");

    let timer = 0;
    const anim = setInterval(() => {
        timer++;
        pulse1.setAttribute("r", (40 + timer * 5).toString());
        pulse2.setAttribute("r", (50 + timer * 8).toString());
        
        if (timer >= 10) {
            clearInterval(anim);
            pulse1.setAttribute("opacity", "0");
            pulse2.setAttribute("opacity", "0");
            wireTrig.setAttribute("stroke", "#a1a1aa");
            wireEcho.setAttribute("stroke", "#a1a1aa");
        }
    }, 50);
}

function processMeasurement(distance) {
    // 1. Calculations
    let fillPercent = 0.0;
    if (distance < EMPTY_HEIGHT) {
        fillPercent = ((EMPTY_HEIGHT - distance) / (EMPTY_HEIGHT - FULL_HEIGHT)) * 100.0;
    }
    fillPercent = Math.max(0.0, Math.min(fillPercent, 100.0));
    
    // Round distance & percentage
    distance = Math.round(distance * 10) / 10;
    fillPercent = Math.round(fillPercent * 10) / 10;
    
    // Status text definition
    let status = "EMPTY";
    let alertText = "NORMAL";
    if (fillPercent >= 90.0) {
        status = "FULL";
        alertText = "TRIGGERED";
    } else if (fillPercent >= 50.0) {
        status = "HALF-FULL";
    }
    
    // 2. Update stats cards
    document.getElementById("valDistance").textContent = `${distance} cm`;
    document.getElementById("valFillPercentage").textContent = `${fillPercent}%`;
    document.getElementById("lblBinStatus").textContent = `Bin ${status}`;
    document.getElementById("valAlertStatus").textContent = alertText;
    
    const alertCard = document.getElementById("cardAlert");
    const alertIcon = document.getElementById("iconAlert");
    const alertDesc = document.getElementById("lblAlertDesc");
    
    if (alertText === "TRIGGERED") {
        alertCard.classList.add("danger");
        alertIcon.className = "stat-icon ok danger";
        alertIcon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
        alertDesc.textContent = "Buzzer active! Full Alert!";
    } else {
        alertCard.classList.remove("danger");
        alertIcon.className = "stat-icon ok";
        alertIcon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
        alertDesc.textContent = "Buzzer & Flash Off";
    }

    // 3. Update sliders values
    document.getElementById("sliderValLabel").textContent = `${status} (${fillPercent}%)`;
    
    // 4. Update LCD graphics screen
    const line1 = document.getElementById("lcdLine1");
    const line2 = document.getElementById("lcdLine2");
    document.getElementById("lcdBacklight").setAttribute("opacity", "0.9");
    
    line1.textContent = `Fill: ${fillPercent}% [${status}]`;
    line2.textContent = `Dist: ${distance} cm`;

    // 5. Update physical bin graphics representation
    const binWaves = document.getElementById("binWaterWave");
    const binBox = document.getElementById("physicalBin");
    const indicatorText = document.getElementById("binIndicatorVal");
    
    binWaves.style.height = `${fillPercent}%`;
    indicatorText.textContent = `${fillPercent}%`;
    
    // Remove old classes
    binBox.classList.remove("warning", "danger");
    if (status === "FULL") {
        binBox.classList.add("danger");
    } else if (status === "HALF-FULL") {
        binBox.classList.add("warning");
    }

    // 6. Actuators outputs controls
    updateVisualActuators(fillPercent, status);
    
    // 7. Graph Updates
    addChartPoint(fillPercent);
    
    // 8. Serial and Cloud sync console mocks
    logTelemetryPacket(distance, fillPercent, status, alertText);
}

function updateVisualActuators(fillPercent, status) {
    const ledGreen = document.getElementById("ledGreen");
    const ledRed = document.getElementById("ledRed");
    const soundWave1 = document.getElementById("soundWave1");
    const soundWave2 = document.getElementById("soundWave2");
    
    // Clear blink intervals
    clearInterval(blinkInterval);
    ledGreen.setAttribute("opacity", "0.2");
    ledRed.setAttribute("opacity", "0.2");
    soundWave1.setAttribute("opacity", "0");
    soundWave2.setAttribute("opacity", "0");
    stopBuzzerTone();

    if (status === "FULL") {
        // Red flashing LED and buzzer sounds
        let isHigh = false;
        blinkInterval = setInterval(() => {
            isHigh = !isHigh;
            if (isHigh) {
                ledRed.setAttribute("opacity", "0.9");
                soundWave1.setAttribute("opacity", "0.8");
                soundWave2.setAttribute("opacity", "0.6");
                triggerBuzzerTone(2300); // sound beep
            } else {
                ledRed.setAttribute("opacity", "0.2");
                soundWave1.setAttribute("opacity", "0");
                soundWave2.setAttribute("opacity", "0");
                stopBuzzerTone();
            }
        }, 400);
    } 
    else if (status === "HALF-FULL") {
        // Warning: both LEDs remain lit (combines to yellow)
        ledGreen.setAttribute("opacity", "0.9");
        ledRed.setAttribute("opacity", "0.9");
    } 
    else {
        // Safe: Green LED ON
        ledGreen.setAttribute("opacity", "0.9");
        ledRed.setAttribute("opacity", "0.2");
    }
}

function setSliderValue(val) {
    const slider = document.getElementById("sliderWasteHeight");
    slider.value = val;
    if (isSimActive) {
        processMeasurement(val);
    } else {
        alert("Please start the simulator first by clicking 'Start Sim'!");
    }
}

// ==========================================
// 5. AUDIO ALARM (WEB AUDIO API)
// ==========================================

function triggerBuzzerTone(freq) {
    if (!audioCtx || audioCtx.state === 'suspended') {
        return; // wait user gesture validation
    }
    
    try {
        stopBuzzerTone();
        activeOscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        activeOscillator.type = "sine";
        activeOscillator.frequency.value = freq;
        
        gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime); // Low volume
        
        activeOscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        activeOscillator.start();
    } catch (e) {
        console.error("Audio engine failed: ", e);
    }
}

function stopBuzzerTone() {
    if (activeOscillator) {
        try {
            activeOscillator.stop();
        } catch(e){}
        activeOscillator = null;
    }
}

// ==========================================
// 6. CLOUD DATA SIMULATOR CONSOLE
// ==========================================

function logTelemetryPacket(distance, fillPercent, status, alert) {
    const tsPulse = document.getElementById("tsPulse");
    const blynkPulse = document.getElementById("blynkPulse");
    
    // Flicker upload indicators
    tsPulse.classList.add("pulse");
    blynkPulse.classList.add("pulse");
    
    setTimeout(() => {
        tsPulse.classList.remove("pulse");
        blynkPulse.classList.remove("pulse");
    }, 400);

    const timestamp = getFormattedTimestamp();
    const tsLog = `[ThingSpeak] Broadcast - f1(dist): ${distance} | f2(percent): ${fillPercent} | f3(status): ${status === "FULL" ? 2 : status === "HALF-FULL" ? 1 : 0}`;
    const blynkLog = `[Blynk REST] Broadcast - v1(percent): ${fillPercent}% | v2(dist): ${distance}cm`;
    
    writeConsoleLine(tsLog, "info");
    writeConsoleLine(blynkLog, "success");

    // Append to data table ledger
    addLedgerRow(timestamp, distance, fillPercent, status, alert);
}

function writeConsoleLine(text, type = "") {
    const consoleBox = document.getElementById("logConsole");
    const line = document.createElement("div");
    line.className = `console-line ${type}`;
    line.textContent = text;
    consoleBox.appendChild(line);
    consoleBox.scrollTop = consoleBox.scrollHeight;
}

// ==========================================
// 7. CHART BUILDER (CHART.JS)
// ==========================================

function initChart() {
    const ctx = document.getElementById("trendChart").getContext("2d");
    
    // Seed initials
    const labels = [];
    const dataPoints = [];
    
    for (let i = 12; i >= 1; i--) {
        const time = new Date(Date.now() - i * 60 * 1000);
        labels.push(time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        dataPoints.push(Math.round(20 + Math.sin(i / 2) * 15));
    }

    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Trash Fill Level (%)',
                data: dataPoints,
                borderColor: '#0d9488',
                backgroundColor: 'rgba(13, 148, 136, 0.15)',
                fill: true,
                tension: 0.4,
                borderWidth: 2,
                pointRadius: 3,
                pointBackgroundColor: '#2dd4bf'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#94a3b8',
                        font: { family: 'Outfit' }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8', font: { family: 'Outfit', size: 10 } }
                },
                y: {
                    min: 0,
                    max: 100,
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8', font: { family: 'Outfit' } }
                }
            }
        }
    });
}

function addChartPoint(val) {
    if (!trendChart) return;
    
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    trendChart.data.labels.push(nowLabel);
    trendChart.data.datasets[0].data.push(val);
    
    // Shift old records if data exceeds 15 points
    if (trendChart.data.labels.length > 15) {
        trendChart.data.labels.shift();
        trendChart.data.datasets[0].data.shift();
    }
    
    trendChart.update("none"); // Update silently without heavy anim lag
}

// ==========================================
// 8. DATA LEDGER & EXPORTS
// ==========================================

function prefillLedgerTable() {
    // Seed initial rows
    const baseTime = Date.now();
    for (let i = 8; i >= 1; i--) {
        const time = new Date(baseTime - i * 15 * 60 * 1000).toLocaleString();
        const dist = Math.round((20 + (i * 3)) * 10) / 10;
        const percent = Math.round(((45 - dist) / 40) * 100 * 10) / 10;
        const status = percent >= 90.0 ? "FULL" : percent >= 50.0 ? "HALF-FULL" : "EMPTY";
        const alert = percent >= 90.0 ? "TRIGGERED" : "NORMAL";
        addLedgerRow(time, dist, percent, status, alert, false);
    }
}

function addLedgerRow(timestamp, distance, fillPercent, status, alert, prepend = true) {
    const tableBody = document.getElementById("ledgerBody");
    const row = document.createElement("tr");
    
    // Status Badge classes
    let statusClass = "empty";
    if (status === "FULL") statusClass = "full";
    else if (status === "HALF-FULL") statusClass = "half";
    
    // Alert Badge class
    const alertClass = alert === "TRIGGERED" ? "triggered" : "normal";

    row.innerHTML = `
        <td>${timestamp}</td>
        <td>${distance} cm</td>
        <td>${fillPercent}%</td>
        <td><span class="badge-status ${statusClass}">${status}</span></td>
        <td><span class="badge-alert ${alertClass}">${alert}</span></td>
    `;

    // Cache log locally for CSV download
    const logObj = { timestamp, distance, fillPercent, status, alert };
    if (prepend) {
        tableBody.insertBefore(row, tableBody.firstChild);
        logDataList.unshift(logObj);
    } else {
        tableBody.appendChild(row);
        logDataList.push(logObj);
    }
    
    // Keep ledger to max 50 entries
    if (tableBody.children.length > 50) {
        tableBody.removeChild(tableBody.lastChild);
        logDataList.pop();
    }
}

function downloadCSV() {
    if (logDataList.length === 0) {
        alert("No logs available to export.");
        return;
    }
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Timestamp,Distance (cm),Fill Percentage (%),Status,Alert Status\n";
    
    logDataList.forEach(log => {
        csvContent += `"${log.timestamp}",${log.distance},${log.fillPercent},"${log.status}","${log.alert}"\n`;
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "smart_waste_bin_logs.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ==========================================
// 9. FLASHCARD PLACEMENT PREPARATION
// ==========================================

function updateFlashcard() {
    const activeData = INTERVIEW_QUESTIONS[currentCardIndex];
    const card = document.getElementById("activeFlashcard");
    
    // Remove flipped class first
    card.classList.remove("flipped");
    
    setTimeout(() => {
        document.getElementById("cardNum").textContent = `Question ${currentCardIndex + 1} of ${INTERVIEW_QUESTIONS.length}`;
        document.getElementById("cardQuestion").textContent = activeData.q;
        document.getElementById("cardAnswer").textContent = activeData.a;
    }, 150);
}

function changeFlashcard(direction) {
    currentCardIndex += direction;
    
    if (currentCardIndex < 0) {
        currentCardIndex = INTERVIEW_QUESTIONS.length - 1;
    } else if (currentCardIndex >= INTERVIEW_QUESTIONS.length) {
        currentCardIndex = 0;
    }
    
    updateFlashcard();
}

// ==========================================
// 10. UTILITY FUNCTIONS
// ==========================================

function getFormattedTimestamp() {
    const now = new Date();
    return now.toLocaleString();
}
