#include <HardwareSerial.h>

HardwareSerial SerialGSM(2);  // Using UART2

#define GSM_RX 16  // RX2
#define GSM_TX 17  // TX2
#define GSM_POWER 4  // Optional power control

// GSM Module credentials
#define GSM_NUMBER "+639472123954"      // SMART
#define TARGET_NUMBER "+639975489835"   // TM

void setup() {
  // Initialize serial for debugging
  Serial.begin(115200);
  
  // Initialize GSM module serial
  SerialGSM.begin(9600, SERIAL_8N1, GSM_RX, GSM_TX);
  
  // Optional: Configure power pin
  pinMode(GSM_POWER, OUTPUT);
  digitalWrite(GSM_POWER, HIGH);
  delay(2000);  // Wait for module to start
  
  Serial.println("\n=== GSM SMS Debug Mode ===");
  Serial.println("Testing SIM800A GSM Module with SMS functionality...\n");
  
  // Test basic communication
  sendATCommand("AT");
  delay(1000);
  
  // Check module info
  sendATCommand("ATI");
  delay(1000);
  
  // Check SIM card
  sendATCommand("AT+CPIN?");
  delay(1000);
  
  // Check network registration
  sendATCommand("AT+CREG?");
  delay(1000);
  
  // Check signal strength
  sendATCommand("AT+CSQ");
  delay(1000);
  
  // Set SMS mode to text (not PDU)
  Serial.println("\n--- Setting SMS Mode to Text ---");
  sendATCommand("AT+CMGF=1");
  delay(1000);
  
  // Get current SMS center number
  Serial.println("\n--- Checking SMS Service Center ---");
  sendATCommand("AT+CSCA?");
  delay(1000);
  
  // Check if SMS is supported
  Serial.println("\n--- Checking SMS Support ---");
  sendATCommand("AT+CMGS=?");
  delay(1000);
  
  Serial.println("\n=== Ready to send SMS ===");
  Serial.println("Type 'SEND' in Serial Monitor to send test SMS");
  Serial.println("Type 'READ' to read received messages");
  Serial.println("Type 'DELETE' to delete all messages\n");
}

void loop() {
  // Echo communication between Serial and GSM module
  if (SerialGSM.available()) {
    Serial.write(SerialGSM.read());
  }
  
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    command.trim();
    
    if (command == "SEND") {
      sendSMS();
    } 
    else if (command == "READ") {
      readSMS();
    } 
    else if (command == "DELETE") {
      deleteSMS();
    }
    else if (command.length() > 0) {
      // Send custom AT command
      sendATCommand(command);
    }
  }
}

void sendATCommand(String command) {
  Serial.println("[SEND] " + command);
  SerialGSM.println(command);
  delay(500);
  
  // Read response
  while (SerialGSM.available()) {
    String response = SerialGSM.readString();
    Serial.println("[RECV] " + response);
  }
}

void sendSMS() {
  Serial.println("\n=== Sending SMS ===");
  Serial.print("From: ");
  Serial.println(GSM_NUMBER);
  Serial.print("To: ");
  Serial.println(TARGET_NUMBER);
  
  // Set SMS recipient
  String command = "AT+CMGS=\"" + String(TARGET_NUMBER) + "\"";
  Serial.println("[SEND] " + command);
  SerialGSM.println(command);
  delay(1000);
  
  // Send message
  String message = "Test SMS from ESP32 GSM Module";
  Serial.println("[SEND] " + message);
  SerialGSM.print(message);
  SerialGSM.write(26);  // Ctrl+Z to send
  delay(2000);
  
  // Read response
  while (SerialGSM.available()) {
    String response = SerialGSM.readString();
    Serial.println("[RECV] " + response);
  }
  
  Serial.println("SMS sent!\n");
}

void readSMS() {
  Serial.println("\n=== Reading SMS Messages ===");
  sendATCommand("AT+CMGL=\"ALL\"");
  delay(2000);
}

void deleteSMS() {
  Serial.println("\n=== Deleting All SMS Messages ===");
  sendATCommand("AT+CMGD=1,4");  // Delete all messages
  delay(1000);
}
