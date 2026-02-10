/*
 * ESP32 Dev Module + MFRC522 RFID Reader + SIM800L V2
 * SmarTic - RFID Scanner with GSM Module
 * 
 * WIRING DIAGRAM:
 * ===============
 * 
 * MFRC522 RFID (SPI):
 * -------------------
 * ESP32 Pin    MFRC522 Pin
 * ---------    -----------
 
 * GPIO 5       SDA (SS)
 * GPIO 18      SCK
 * GPIO 23      MOSI
 * GPIO 19      MISO
 * GND          GND
 * GPIO 4       RST
 * 3.3V         VCC
 * 
 * SIM800L V2 (UART):
 * ------------------
 * ESP32 Pin    SIM800L Pin
 * ---------    -----------
 * GPIO 16      TXD (SIM RX)
 * GPIO 17      RXD (SIM TX)
 * GND          GND
 * (External)   VCC (3.7-4.2V from LiPo or 5V via module regulator)
 * 
 * INDICATORS:
 * -----------
 * GPIO 25      Green LED (+) -> 220Ω -> GND
 * GPIO 26      Red LED (+)   -> 220Ω -> GND
 * GPIO 27      Buzzer (+)    -> GND
 * 
 * IMPORTANT NOTES:
 * - MFRC522 operates at 3.3V - DO NOT connect to 5V!
 * - SIM800L V2 has onboard regulator, can use 5V input
 * - SIM800L needs good power supply (2A peak during transmission)
 * - Use 220Ω resistors for LEDs
 * - Active buzzer recommended
 */

#include <SPI.h>
#include <MFRC522.h>

// MFRC522 Pin Definitions
#define SS_PIN      5     // SDA/SS pin
#define RST_PIN     4     // Reset pin

// SIM800L Pin Definitions (UART2)
// RX2 = GPIO 16, TX2 = GPIO 17 on your board
#define SIM800_RX   16    // ESP32 RX2 <- SIM800L TXD
#define SIM800_TX   17    // ESP32 TX2 -> SIM800L RXD

// Indicator Pin Definitions
#define GREEN_LED   25    // Success indicator
#define RED_LED     26    // Error indicator
#define BUZZER      27    // Audio feedback

// Create MFRC522 instance
MFRC522 rfid(SS_PIN, RST_PIN);
MFRC522::MIFARE_Key key;

// SIM800L Serial
HardwareSerial sim800(2); // Use UART2

// Variables
String lastUID = "";
unsigned long lastReadTime = 0;
const unsigned long READ_DELAY = 1500;

// SIM800L status
bool sim800Ready = false;

void setup() {
  Serial.begin(115200);
  while (!Serial);
  
  Serial.println();
  Serial.println("================================");
  Serial.println("  ESP32 RFID + GSM Scanner");
  Serial.println("  SmarTic");
  Serial.println("================================");
  
  // Print unique ESP32 identification
  uint64_t chipid = ESP.getEfuseMac();
  Serial.print("[INFO] ESP32 Chip ID: ");
  Serial.printf("%04X%08X\n", (uint32_t)(chipid >> 32), (uint32_t)chipid);
  
  Serial.println();
  
  // Initialize indicator pins
  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, LOW);
  digitalWrite(BUZZER, LOW);
  
  // Initialize SPI for MFRC522
  Serial.print("[INIT] Starting SPI... ");
  SPI.begin();
  Serial.println("OK");
  
  // Initialize MFRC522
  Serial.print("[INIT] Starting MFRC522... ");
  rfid.PCD_Init();
  delay(100);
  
  byte version = rfid.PCD_ReadRegister(rfid.VersionReg);
  if (version == 0x00 || version == 0xFF) {
    Serial.println("FAILED!");
    Serial.println("[ERROR] MFRC522 not detected!");
    while (1) { errorBlink(); }
  }
  Serial.println("OK");
  
  // Set antenna gain to max
  rfid.PCD_SetAntennaGain(rfid.RxGain_max);
  
  // Prepare default key
  for (byte i = 0; i < 6; i++) {
    key.keyByte[i] = 0xFF;
  }
  
  // Initialize SIM800L
  Serial.print("[INIT] Starting SIM800L... ");
  sim800.begin(9600, SERIAL_8N1, SIM800_RX, SIM800_TX);
  delay(1000);
  
  // Test SIM800L with AT command
  sim800Ready = testSIM800();
  if (sim800Ready) {
    Serial.println("OK");
    Serial.println("[INFO] GSM module ready");
  } else {
    Serial.println("NOT DETECTED (optional)");
  }
  
  Serial.println();
  Serial.println("[READY] Waiting for RFID card...");
  Serial.println("================================");
  Serial.println();
  
  startupBeep();
}

void loop() {
  // Check for new card
  if (!rfid.PICC_IsNewCardPresent()) {
    return;
  }
  
  if (!rfid.PICC_ReadCardSerial()) {
    return;
  }
  
  // Prevent duplicate reads
  String currentUID = getUID();
  unsigned long currentTime = millis();
  
  if (currentUID == lastUID && (currentTime - lastReadTime) < READ_DELAY) {
    rfid.PICC_HaltA();
    rfid.PCD_StopCrypto1();
    return;
  }
  
  lastUID = currentUID;
  lastReadTime = currentTime;
  
  // Card detected feedback
  cardDetectedBeep();
  
  // Get card type
  MFRC522::PICC_Type piccType = rfid.PICC_GetType(rfid.uid.sak);
  
  // Output JSON for SmartGrid integration
  Serial.print("[JSON] ");
  Serial.print("{\"uid\":\"");
  Serial.print(currentUID);
  Serial.print("\",\"type\":\"");
  Serial.print(rfid.PICC_GetTypeName(piccType));
  Serial.print("\",\"timestamp\":");
  Serial.print(millis());
  Serial.println("}");
  
  // Halt card
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}

// ============================================
// RFID FUNCTIONS
// ============================================

String getUID() {
  String uid = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();
  return uid;
}

// ============================================
// SIM800L FUNCTIONS
// ============================================

bool testSIM800() {
  sim800.println("AT");
  delay(500);
  
  String response = "";
  while (sim800.available()) {
    response += (char)sim800.read();
  }
  
  return response.indexOf("OK") != -1;
}

// Send SMS (for future use - alerts, notifications)
bool sendSMS(String phoneNumber, String message) {
  if (!sim800Ready) return false;
  
  sim800.println("AT+CMGF=1"); // Text mode
  delay(200);
  
  sim800.print("AT+CMGS=\"");
  sim800.print(phoneNumber);
  sim800.println("\"");
  delay(200);
  
  sim800.print(message);
  sim800.write(26); // Ctrl+Z to send
  delay(1000);
  
  String response = "";
  while (sim800.available()) {
    response += (char)sim800.read();
  }
  
  return response.indexOf("OK") != -1;
}

// Get signal strength
int getSignalStrength() {
  if (!sim800Ready) return -1;
  
  sim800.println("AT+CSQ");
  delay(500);
  
  String response = "";
  while (sim800.available()) {
    response += (char)sim800.read();
  }
  
  // Parse CSQ response: +CSQ: XX,YY
  int idx = response.indexOf("+CSQ:");
  if (idx != -1) {
    int comma = response.indexOf(",", idx);
    String rssi = response.substring(idx + 6, comma);
    return rssi.toInt();
  }
  return -1;
}

// ============================================
// FEEDBACK FUNCTIONS
// ============================================

void startupBeep() {
  for (int i = 0; i < 2; i++) {
    digitalWrite(GREEN_LED, HIGH);
    digitalWrite(BUZZER, HIGH);
    delay(100);
    digitalWrite(GREEN_LED, LOW);
    digitalWrite(BUZZER, LOW);
    delay(100);
  }
}

void cardDetectedBeep() {
  digitalWrite(GREEN_LED, HIGH);
  digitalWrite(BUZZER, HIGH);
  delay(150);
  digitalWrite(BUZZER, LOW);
  delay(100);
  digitalWrite(GREEN_LED, LOW);
}

void successBeep() {
  digitalWrite(GREEN_LED, HIGH);
  digitalWrite(BUZZER, HIGH);
  delay(100);
  digitalWrite(BUZZER, LOW);
  delay(50);
  digitalWrite(BUZZER, HIGH);
  delay(100);
  digitalWrite(BUZZER, LOW);
  delay(300);
  digitalWrite(GREEN_LED, LOW);
}

void errorBeep() {
  for (int i = 0; i < 3; i++) {
    digitalWrite(RED_LED, HIGH);
    digitalWrite(BUZZER, HIGH);
    delay(100);
    digitalWrite(RED_LED, LOW);
    digitalWrite(BUZZER, LOW);
    delay(100);
  }
}

void errorBlink() {
  for (int i = 0; i < 3; i++) {
    digitalWrite(RED_LED, HIGH);
    digitalWrite(BUZZER, HIGH);
    delay(100);
    digitalWrite(RED_LED, LOW);
    digitalWrite(BUZZER, LOW);
    delay(100);
  }
  delay(500);
}
