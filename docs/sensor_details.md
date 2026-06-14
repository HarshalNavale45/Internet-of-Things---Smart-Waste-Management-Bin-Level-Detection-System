# Hardware Science: ESP32 & HC-SR04 Sensor Details

This document provides a detailed technical breakdown of the core hardware components used in the **Smart Waste Management & Bin Level Detection System**.

---

## 1. ESP32 Microcontroller
The ESP32 is a low-cost, low-power system on a chip (SoC) microcontroller with integrated Wi-Fi and dual-mode Bluetooth. It is powered by a Tensilica Xtensa 32-bit LX6 dual-core processor, running at up to 240 MHz.

### Key Specifications:
- **Processor:** Dual-core Xtensa 32-bit LX6
- **Wireless Connectivity:** Wi-Fi 802.11 b/g/n (up to 150 Mbps) and Bluetooth v4.2 BR/EDR & BLE
- **Memory:** 520 KB SRAM, 4 MB external flash
- **GPIO Pins:** 36 pins supporting UART, SPI, I2C, PWM, ADC, and DAC
- **Operating Voltage:** 3.3V (VCC inputs accept 5V via USB LDO regulator)

### Why ESP32 is chosen over Arduino Uno:
1. **Built-in Wi-Fi:** Eliminates the need for expensive external shields (like ESP8266 or Ethernet shields).
2. **Speed & Processing Power:** Dual-core processor enables multi-tasking (e.g., executing local sensor calculations on Core 1 while handling secure HTTPS uploads to Blynk/ThingSpeak on Core 0).
3. **Low Power Capabilities:** Supports deep sleep states (~10µA), allowing the system to run on lithium batteries for months by waking up only to read sensors and upload telemetry.

---

## 2. HC-SR04 Ultrasonic Distance Sensor
The HC-SR04 is a widely used non-contact distance measurement sensor. It uses sonar to determine the distance to an object, mimicking the echolocation mechanism of bats.

### Core Specifications:
- **Operating Voltage:** 5V DC
- **Operating Current:** 15 mA
- **Working Frequency:** 40 kHz
- **Measurement Range:** 2 cm to 400 cm (approx. 1 inch to 13 feet)
- **Measuring Angle:** 15 degrees
- **Trigger Input Signal:** 10µs TTL pulse
- **Echo Output Signal:** TTL pulse proportional to the distance

### Theory of Echolocation & Wave Physics:
1. The microcontroller drives the `Trigger` (Trig) pin **HIGH** for exactly **10 microseconds**.
2. The sensor internally shoots an ultrasonic sonic burst consisting of **8 pulses at 40 kHz** through the transmitter transducer ("T" cylinder).
3. These ultrasonic pressure waves travel through air. If they strike an obstacle (e.g., a pile of garbage), they reflect back.
4. The receiver transducer ("R" cylinder) detects this return wave and drives the `Echo` pin **HIGH**.
5. The Echo pin stays **HIGH** for the exact amount of time it took the sound wave to travel to the obstacle and bounce back.
6. The microcontroller measures this time duration ($\Delta t$) in microseconds ($\mu s$).

---

## 3. Mathematical Formula for Distance & Waste Calculation

### Distance Formula:
Sound travels through air at approximately $343 \text{ meters/second}$ at room temperature ($20^\circ\text{C}$).
To convert this to a usable microsecond speed:
$$v = 343 \text{ m/s} = 34,300 \text{ cm/s} = 0.0343 \text{ cm/\mu s}$$

Because the sonic wave must travel **to the obstacle and return back**, the total distance covered is twice the physical distance. Thus:
$$\text{Distance (cm)} = \frac{\text{Echo Pulse Duration in microseconds } (\Delta t) \times 0.0343}{2}$$

$$\text{Distance (cm)} = \frac{\text{Echo Pulse Duration in microseconds }}{58.3}$$

### Bin Fill Level Percentage Formula:
Let:
- $H_{bin}$ = Total height of the waste bin (distance from sensor to the bottom).
- $D_{empty}$ = Distance reading when the bin is completely empty.
- $D_{full}$ = Distance reading when the bin is full (minimum safe distance from the sensor to prevent trash touching the transmitter).
- $D_{current}$ = Current distance measured by the sensor.

The current height of the waste ($H_{waste}$) inside the bin is:
$$H_{waste} = D_{empty} - D_{current}$$

The maximum allowable height of waste is:
$$H_{max} = D_{empty} - D_{full}$$

Therefore, the Waste Fill Percentage ($P_{fill}$) is:
$$P_{fill} = \left( \frac{D_{empty} - D_{current}}{D_{empty} - D_{full}} \right) \times 100\%$$

*Note:* If $D_{current} \ge D_{empty}$, the fill level is constrained to $0\%$. If $D_{current} \le D_{full}$, it is capped at $100\%$.
