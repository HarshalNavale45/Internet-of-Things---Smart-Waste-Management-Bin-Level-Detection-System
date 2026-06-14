# 🚀 Smart Waste Management & Bin Level Detection System

An industry-oriented, course-ready Internet of Things (IoT) solution demonstrating edge computing, wave-physics telemetry, and real-time cloud data pipelines. This project features dual implementations: a physical hardware firmware codebase for the ESP32 microcontroller and a fully interactive browser-based virtual circuit simulator.

![ESP32](https://img.shields.io/badge/ESP32-DF3A2C?style=for-the-badge&logo=espressif&logoColor=white)
![C++](https://img.shields.io/badge/C++-00599C?style=for-the-badge&logo=cplusplus&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Chart.js](https://img.shields.io/badge/Chart.js-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)

---

## 📌 Table of Contents
1. [Key Features & Capabilities](#-key-features--capabilities)
2. [Technology Stack](#-technology-stack)
3. [Directory Layout](#-directory-layout)
4. [Hardware Configuration & Connection Guide](#-hardware-configuration--connection-guide)
5. [Calibration Procedures](#-calibration-procedures)
6. [Hardware Troubleshooting Ledger](#-hardware-troubleshooting-ledger)
7. [Running the Local Web Simulator](#-running-the-local-web-simulator)
8. [Submission Checklist & Deliverables](#-submission-checklist--deliverables)
9. [Key Learning Outcomes & Future Scope](#-key-learning-outcomes--future-scope)

---

## 🌟 Key Features & Capabilities

* **📡 Non-Contact Ultrasonic Measurement:** Implements real-time echo-duration tracking via HC-SR04 sensors to compute trash level without physical contact.
* **⚡ Smart Power Optimization:** Design structures modeled for ESP32 deep-sleep cycling to maximize battery longevity (~10µA sleep draw).
* **🖥️ Local Visual Status Node:** Real-time feedback displays on an I2C 16x2 LCD screen alongside RGB status LEDs (Green for space, Red flashing for full).
* **🔊 Acoustic Overflow Alarm:** Active buzzer signals immediate dispatch warnings locally when trash levels exceed $\ge 90\%$.
* **📈 Dynamic Web Dashboard:** Real-time telemetry plotting using Chart.js, mock Blynk/ThingSpeak uploads, and simulated data ledger streams.
* **💾 Data Ledger Exporter:** Local history tables allow operators to instantly download structured CSV spreadsheets.
* **🖨️ Printable Summary Reports:** Print-ready CSS styles enable saving clean, visual PDF operations reports directly from the web browser.

---

## 🛠 Technology Stack

### Edge Hardware Logic
* **Microcontroller:** ESP32-WROOM-32D (Dual-Core 32-bit Xtensa LX6 CPU at 240MHz).
* **Sensors:** HC-SR04 Ultrasonic Distance Sensor.
* **Actuators:** Active Buzzer, status LEDs.
* **Display:** I2C Character LCD Display (16x2, powered by PCF8574 chip).
* **Development Environment:** Arduino IDE (C++ programming framework).

### Web Analytics Dashboard
* **Structure & UI:** Semantic HTML5 and custom Vanilla CSS3 (Glassmorphism layout, responsive grids, dark mode styling).
* **Interactions & Simulation:** JavaScript (ES6+), Web Audio API (for virtual buzzer alarm sound waves).
* **Visualization:** Chart.js library for scrolling data trend analytics.
* **Local Backend Server:** Python 3.x (`http.server` wrapper).

---

## 📁 Directory Layout

```
Smart-Waste-Management-Bin-Level-Detection-System/
├── arduino_code/
│   └── smart_waste_esp32.ino        # Core ESP32 + HC-SR04 C++ Arduino code
├── python_simulation/
│   └── simulate_bin_data.py         # Python log generator & report compiler
├── dashboard/
│   ├── index.html                   # Glassmorphic dashboard & circuit simulator
│   ├── styles.css                   # Responsive dark UI styling
│   └── script.js                    # Web Audio, Chart.js, & simulator logic
├── data/
│   └── bin_history.csv              # Aggregated historical log database
├── outputs/
│   └── waste_report.html            # Compiled printable HTML operations report
├── docs/
│   └── sensor_details.md            # In-depth sensor specifications
├── circuit_diagram/
│   └── connection_guide.md          # Wiring mapping guide
├── reports/
│   └── project_report.md            # Academic submission report templates
├── requirements.txt                 # Python dependencies
└── main.py                          # Local server launcher
```

---

## 🔌 Hardware Configuration & Connection Guide

The ESP32 operates at a **3.3V logic level**, while the HC-SR04 requires a **5V supply** and returns a **5V output signal** on its Echo pin. 

> [!WARNING]
> Connecting the 5V Echo pin directly to an ESP32 GPIO pin can permanently damage the microcontroller. You must step down the signal using a resistor voltage divider.

```
       HC-SR04 Echo Pin (5V Output)
                 │
                 ├──[ 1kΩ Resistor ]
                 │
                 ├─── To ESP32 GPIO 13 (3.3V Input)
                 │
                 └──[ 2kΩ Resistor ]
                         │
                        GND
```

### Full Pinout Mapping
| Component | Pin Label | ESP32 GPIO Pin | Description | Recommended Wire Color |
| :--- | :--- | :--- | :--- | :--- |
| **HC-SR04** | VCC | Vin (5V) | Sensor power supply | Red |
| **HC-SR04** | Trig | GPIO 12 | Ultrasonic trigger pulse output | Orange |
| **HC-SR04** | Echo | GPIO 13 | Echo duration input (via divider) | Yellow |
| **HC-SR04** | GND | GND | Common ground | Black |
| **I2C LCD** | SDA | GPIO 21 | Serial Data Line | Blue |
| **I2C LCD** | SCL | GPIO 22 | Serial Clock Line | Green |
| **Green LED** | Anode | GPIO 14 | status OK indicator (220Ω resistor) | Green |
| **Red LED** | Anode | GPIO 27 | Full / Warning indicator (220Ω resistor)| Red |
| **Buzzer** | Positive | GPIO 25 | Active Buzzer pin; negative to GND | Brown |

---

## 📐 Calibration Procedures

To calibrate the system for a custom physical container size, adjust the following parameters inside the firmware codebase (`arduino_code/smart_waste_esp32.ino`):

1. **`TOTAL_BIN_HEIGHT`:** Measure the depth of the container from the sensor face to the bottom. Set this value (in cm) as the baseline.
2. **`EMPTY_DISTANCE`:** Set this slightly less than the total height (e.g., total height minus 2-5 cm) to account for floor reflections and sensor dead zones.
3. **`FULL_DISTANCE`:** Set this to the maximum height you want waste to reach before triggering alerts (minimum 5 cm to prevent waste from making physical contact with the sensor grid).

---

## 🩺 Hardware Troubleshooting Ledger

| Issue | Potential Cause | Troubleshooting Steps |
| :--- | :--- | :--- |
| **Sensor reads constant 0 cm or out of range** | Loose connections or logic level issues | Check Echo and Trig connections. Ensure the resistor voltage divider is wired correctly and the sensor shares a common Ground (GND) with the ESP32. |
| **LCD backlit on, but text is blank** | Incorrect contrast adjustment | Locate the blue potentiometer on the back of the I2C LCD board. Use a small flathead screwdriver to rotate the screw until characters appear. |
| **Buzzer does not make sound** | Passive piezo used instead of active buzzer | Verify the buzzer type. An active buzzer sounds automatically when GPIO 25 is driven HIGH. A passive buzzer requires generating PWM tone frequencies via software. |
| **Wi-Fi connection fails to establish** | Incompatible router frequency bands | Ensure the router is broadcasting on the 2.4 GHz band. The ESP32 does not support 5 GHz Wi-Fi networks. Double-check SSID spelling and password syntax. |

---

## 🖥️ Running the Local Web Simulator

If you do not have physical microcontroller hardware available, you can launch the complete browser-based interactive simulation environment.

### Step-by-Step Launch Instructions
1. Verify Python 3.x is installed on your computer.
2. Open your terminal in the project directory and install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the local launcher server:
   ```bash
   python main.py
   ```
4. A web browser window will open automatically at:
   `http://127.0.0.1:8000/dashboard/index.html`

---

## 📊 Submission Checklist & Deliverables

For course verification and lab submissions, ensure you capture and compile the following visual files:
- [ ] **Project Layout:** Screenshot of the directory structure opened in your code editor.
- [ ] **Local Dashboard Simulator:** Screenshot of the dashboard in action with the green LED lit.
- [ ] **Critical Warning State:** Screenshot showing the red alarm flashing and the LCD displaying the `[FULL!]` warning message.
- [ ] **Live Telemetry Charts:** Screenshot of the Chart.js line curve reflecting slider adjustments.
- [ ] **Downloaded Ledger:** Spreadsheet view of `smart_waste_bin_logs.csv` showing timestamps and fill percentages.
- [ ] **Operational PDF Report:** Printable HTML report compiled in `outputs/waste_report.html` opened and printed to PDF in the browser.

---

## 🎓 Learning Outcomes & Future Scope

* **Wave Physics Modeling:** Practical implementation of ultrasonic time-of-flight measurements and mathematical scaling calculations.
* **Logic Level Shifting:** Understanding the electrical difference between 5V sensor outputs and 3.3V microcontroller inputs.
* **IoT Protocols & APIs:** Understanding Blynk HTTP REST endpoints and ThingSpeak multi-field channel writes.
* **Route Optimization:** Potential extension by feeding fill states of multiple bins to route optimization APIs (e.g. Google Maps Matrix).
* **Sensor Upgrades:** Potential replacement of ultrasonic sensors with VL53L0X Time-of-Flight (ToF) laser sensors to eliminate noise.
