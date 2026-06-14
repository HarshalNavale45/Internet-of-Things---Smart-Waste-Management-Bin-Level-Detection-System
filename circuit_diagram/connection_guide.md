# Circuit Wiring Guide - Smart Waste Bin

This document details the wiring connections required to assemble the physical hardware prototype for the Smart Waste Management & Bin Level Detection System.

## 1. Schematic Connections

| Component | Pin Label | ESP32 GPIO Pin | Wire Color (Recommended) | Description |
| :--- | :--- | :--- | :--- | :--- |
| **HC-SR04** | VCC | Vin (5V) | Red | Sensor operates on 5V supply |
| **HC-SR04** | Trig | GPIO 12 | Orange | Ultrasonic trigger pulse signal |
| **HC-SR04** | Echo | GPIO 13 (via divider) | Yellow | Ultrasonic echo echo pulse signal |
| **HC-SR04** | GND | GND | Black | Ground reference |
| **16x2 LCD** | VCC | Vin (5V) | Red | Power for I2C backpack |
| **16x2 LCD** | GND | GND | Black | Ground reference |
| **16x2 LCD** | SDA | GPIO 21 | Blue | I2C Data line |
| **16x2 LCD** | SCL | GPIO 22 | Green | I2C Clock line |
| **Green LED** | Anode (+) | GPIO 14 | Green | Status OK Indicator pin (active High) |
| **Red LED** | Anode (+) | GPIO 27 | Red | Status Full Indicator pin (active High) |
| **LEDs (Both)**| Cathode (-) | GND (via 220Ω resistor)| Black | Current limiting protection resistor |
| **Buzzer** | Anode (+) | GPIO 25 | Brown | Active alarm pin (active High) |
| **Buzzer** | Cathode (-) | GND | Black | Ground reference |

---

## 2. Crucial Connection Advice (Level Shifting for Echo Pin)
The ESP32 microcontroller pins are **NOT 5V tolerant** (they operate on **3.3V logic**). The HC-SR04 ultrasonic sensor requires a **5V VCC** to operate reliably, and its `Echo` pin will output a **5V signal**. 

Connecting the 5V Echo pin directly to the ESP32 GPIO 13 pin can permanently damage the ESP32 pin. 

### Solution: Use a Voltage Divider
Place a simple resistor voltage divider between the sensor's `Echo` pin and the ESP32 GPIO 13 pin to step down the 5V logic signal to approximately 3.3V.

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

*Formula:*
$$V_{out} = V_{in} \times \left( \frac{R_2}{R_1 + R_2} \right) = 5\text{V} \times \left( \frac{2\text{k}\Omega}{1\text{k}\Omega + 2\text{k}\Omega} \right) \approx 3.33\text{V}$$

This safe, cheap configuration will protect your ESP32 board from burning out!
