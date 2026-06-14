/**
 * Smart Waste Management & Bin Level Detection System
 * Target Device: ESP32
 * Sensors: HC-SR04 Ultrasonic Sensor
 * Actuators: Active Buzzer, LED Indicators (Green, Red), I2C LCD (16x2)
 * Cloud Integration: ThingSpeak (HTTP POST) & Blynk (Virtual Pins)
 * 
 * Course: IoT Course Project / Placement Proof of Work
 */

#include <WiFi.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// ==========================================
// 1. PIN CONFIGURATION
// ==========================================
#define TRIG_PIN       12  // ESP32 GPIO12 connects to HC-SR04 Trigger pin
#define ECHO_PIN       13  // ESP32 GPIO13 connects to HC-SR04 Echo pin
#define BUZZER_PIN     25  // ESP32 GPIO25 connects to Active Buzzer positive pin
#define LED_GREEN_PIN  14  // ESP32 GPIO14 connects to Green LED (Bin OK)
#define LED_RED_PIN    27  // ESP32 GPIO27 connects to Red LED (Bin Full / Critical)

// I2C LCD configuration: Address 0x27, 16 Columns, 2 Rows
LiquidCrystal_I2C lcd(0x27, 16, 2);

// ==========================================
// 2. NETWORK & CLOUD CREDENTIALS
// ==========================================
const char* ssid     = "YOUR_WIFI_SSID";     // Change to your Wi-Fi SSID
const char* password = "YOUR_WIFI_PASSWORD"; // Change to your Wi-Fi Password

// ThingSpeak Settings
const char* tsServer = "api.thingspeak.com";
String tsApiKey      = "YOUR_THINGSPEAK_WRITE_API_KEY"; // Change to your Write API Key

// Blynk Settings (for Blynk IoT library or direct HTTP API)
// If using the official Blynk Library, include <BlynkSimpleEsp32.h>
// Here we show Blynk HTTP upload for a clean, library-independent implementation
String blynkAuth     = "YOUR_BLYNK_AUTH_TOKEN";

// ==========================================
// 3. PHYSICAL SYSTEM CONFIGURATION
// ==========================================
const float TOTAL_BIN_HEIGHT = 50.0; // Total height of the bin in centimeters (sensor to bottom)
const float FULL_THRESHOLD   = 90.0; // Trigger alarm if fill level is >= 90%
const float EMPTY_DISTANCE   = 45.0; // Distance in cm when bin is considered empty (near the bottom)
const float FULL_DISTANCE    = 5.0;  // Distance in cm when bin is considered full (close to the sensor)

// Timing control variables (non-blocking delays)
unsigned long lastUpdate = 0;
const unsigned long updateInterval = 15000; // Send data to cloud every 15 seconds (ThingSpeak limit)
unsigned long lastBlink = 0;
bool redLedState = false;

// ==========================================
// 4. FUNCTION DECLARATIONS
// ==========================================
float getDistance();
float calculateFillPercentage(float distance);
void updateIndicators(float fillPercent);
void updateLCD(float distance, float fillPercent);
void connectToWiFi();
void sendDataToCloud(float distance, float fillPercent, int binStatus);

void setup() {
  // Initialize Serial Monitor
  Serial.begin(115200);
  Serial.println("\n--- Smart Waste Management System Starting ---");

  // Initialize GPIO Pin modes
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_GREEN_PIN, OUTPUT);
  pinMode(LED_RED_PIN, OUTPUT);

  // Initialize Actuators to SAFE/OFF states
  digitalWrite(BUZZER_PIN, LOW);
  digitalWrite(LED_GREEN_PIN, LOW);
  digitalWrite(LED_RED_PIN, LOW);

  // Initialize I2C LCD Screen
  Wire.begin(21, 22); // SDA = GPIO21, SCL = GPIO22
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Smart Waste Bin");
  lcd.setCursor(0, 1);
  lcd.print("Initializing...");
  delay(2000);

  // Establish Wireless Connection
  connectToWiFi();
  
  lcd.clear();
  lcd.print("System Active!");
  delay(1500);
}

void loop() {
  // 1. Read distance from HC-SR04
  float distance = getDistance();
  
  // 2. Calculate waste fill level percentage
  float fillPercent = calculateFillPercentage(distance);
  
  // 3. Manage local visual/audible alert indicators (non-blocking)
  updateIndicators(fillPercent);
  
  // 4. Update the local 16x2 LCD display
  updateLCD(distance, fillPercent);

  // 5. Periodically upload data to the cloud platforms
  unsigned long currentMillis = millis();
  if (currentMillis - lastUpdate >= updateInterval) {
    lastUpdate = currentMillis;
    
    // Status flag: 0 = Empty, 1 = OK/Medium, 2 = FULL Alert
    int binStatus = 0;
    if (fillPercent >= FULL_THRESHOLD) {
      binStatus = 2;
    } else if (fillPercent > 30.0) {
      binStatus = 1;
    }

    sendDataToCloud(distance, fillPercent, binStatus);
  }
}

// ==========================================
// 5. HARDWARE INTERACTION FUNCTIONS
// ==========================================

/**
 * Trigger ultrasonic pulses on HC-SR04 and calculate distance based on Echo response time.
 */
float getDistance() {
  // Clear the trigger pin
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  
  // Set the trigger pin HIGH for 10 microseconds to start a pulse sequence
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  
  // Read echo time in microseconds
  long duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30ms timeout (max distance approx 5 meters)
  
  if (duration == 0) {
    Serial.println("[Warning] Sensor read timeout or out of range. Check wiring.");
    return -1.0; 
  }
  
  // Calculate distance in cm: Sound speed is ~343 m/s = 0.0343 cm/us. Path is double (go & back)
  float distance = duration * 0.0343 / 2.0;
  
  // Apply logic filtering for unrealistic spikes
  if (distance > TOTAL_BIN_HEIGHT) {
    distance = TOTAL_BIN_HEIGHT;
  }
  
  return distance;
}

/**
 * Convert raw ultrasonic distance reading to a physical bin filling percentage.
 */
float calculateFillPercentage(float distance) {
  if (distance <= 0) return 0.0; // Invalid/error readings
  
  // If sensor distance is greater than the empty reference, the bin is empty (0%)
  if (distance >= EMPTY_DISTANCE) {
    return 0.0;
  }
  // If sensor distance is less than the full reference, the bin is full (100%)
  if (distance <= FULL_DISTANCE) {
    return 100.0;
  }
  
  // Linear scaling calculation
  // Percentage = ((Empty_Distance - Current_Distance) / (Empty_Distance - Full_Distance)) * 100
  float percentage = ((EMPTY_DISTANCE - distance) / (EMPTY_DISTANCE - FULL_DISTANCE)) * 100.0;
  return constrain(percentage, 0.0, 100.0);
}

/**
 * Handle LEDs and Buzzer outputs depending on the calculated waste percentage.
 */
void updateIndicators(float fillPercent) {
  unsigned long currentMillis = millis();

  if (fillPercent >= FULL_THRESHOLD) {
    // CRITICAL: Bin is Full or Overfilling
    digitalWrite(LED_GREEN_PIN, LOW);
    
    // Non-blocking red LED blinking (every 250ms)
    if (currentMillis - lastBlink >= 250) {
      lastBlink = currentMillis;
      redLedState = !redLedState;
      digitalWrite(LED_RED_PIN, redLedState);
      
      // Beep buzzer in sync with Red LED
      digitalWrite(BUZZER_PIN, redLedState);
    }
  } 
  else if (fillPercent >= 50.0 && fillPercent < FULL_THRESHOLD) {
    // WARNING: Bin is half-full or higher
    digitalWrite(LED_GREEN_PIN, HIGH);
    digitalWrite(LED_RED_PIN, HIGH); // Yellow warning (both RED & GREEN pins ON on RGB or separate LEDs)
    digitalWrite(BUZZER_PIN, LOW);   // Buzzer silent
  } 
  else {
    // NORMAL/SAFE: Bin has plenty of space
    digitalWrite(LED_GREEN_PIN, HIGH);
    digitalWrite(LED_RED_PIN, LOW);
    digitalWrite(BUZZER_PIN, LOW); // Buzzer silent
  }
}

/**
 * Display sensor readings and status text on I2C LCD screen.
 */
void updateLCD(float distance, float fillPercent) {
  static unsigned long lastLcdUpdate = 0;
  if (millis() - lastLcdUpdate < 1000) return; // Limit updates to once per second to reduce screen flickering
  lastLcdUpdate = millis();

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Fill: ");
  lcd.print((int)fillPercent);
  lcd.print("% ");

  // Right align status text
  if (fillPercent >= FULL_THRESHOLD) {
    lcd.print(" [FULL!]");
  } else if (fillPercent >= 50.0) {
    lcd.print(" [HALF]");
  } else {
    lcd.print(" [EMPTY]");
  }

  lcd.setCursor(0, 1);
  lcd.print("Dist: ");
  lcd.print(distance, 1);
  lcd.print(" cm");
  
  // Debug output to Serial Monitor
  Serial.print("Distance: ");
  Serial.print(distance);
  Serial.print(" cm | Fill: ");
  Serial.print(fillPercent);
  Serial.println("%");
}

// ==========================================
// 6. CLOUD CONNECTIVITY & TELEMETRY
// ==========================================

void connectToWiFi() {
  Serial.print("Connecting to Wi-Fi SSID: ");
  Serial.println(ssid);
  
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n[Network] Connected to Wi-Fi successfully!");
    Serial.print("[Network] IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n[Error] Wi-Fi connection timed out. Booting in Offline Mode.");
  }
}

/**
 * Sends telemetry data to Blynk and ThingSpeak via HTTP client calls.
 */
void sendDataToCloud(float distance, float fillPercent, int binStatus) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[Cloud] Offline - Skipping upload.");
    return;
  }

  WiFiClient client;

  // 1. UPLOAD TO THINGSPEAK (HTTP GET Method)
  if (client.connect(tsServer, 80)) {
    // Field 1: Distance
    // Field 2: Fill Percentage
    // Field 3: Bin Status Code (0: Empty, 1: Medium, 2: Full)
    String tsRequest = "GET /update?api_key=" + tsApiKey +
                       "&field1=" + String(distance) +
                       "&field2=" + String(fillPercent) +
                       "&field3=" + String(binStatus) +
                       " HTTP/1.1\r\n" +
                       "Host: " + String(tsServer) + "\r\n" +
                       "Connection: close\r\n\r\n";
                       
    client.print(tsRequest);
    Serial.println("[ThingSpeak] Telemetry packet sent successfully.");
    client.stop();
  } else {
    Serial.println("[ThingSpeak] Connection failed.");
  }

  // 2. UPLOAD TO BLYNK (HTTP GET REST API Method)
  // Writes to Virtual Pin V1 (Percentage) and Virtual Pin V2 (Distance)
  if (client.connect("blynk.cloud", 80)) {
    String blynkRequest = "GET /external/api/update?token=" + blynkAuth +
                          "&v1=" + String(fillPercent) +
                          "&v2=" + String(distance) +
                          " HTTP/1.1\r\n" +
                          "Host: blynk.cloud\r\n" +
                          "Connection: close\r\n\r\n";
                          
    client.print(blynkRequest);
    Serial.println("[Blynk] Telemetry packet sent successfully.");
    client.stop();
  } else {
    Serial.println("[Blynk] Connection failed.");
  }
}
