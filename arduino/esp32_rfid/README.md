# ESP32 RFID + GSM Scanner - SmarTic

## Hardware Requirements
- ESP32 Dev Module (30-pin or 38-pin)
- MFRC522 RFID Reader Module
- SIM800L V2 GSM Module
- RFID Cards/Tags (13.56MHz MIFARE)
- Green LED + 220Ω resistor
- Red LED + 220Ω resistor
- Active Buzzer (3.3V)
- SIM Card (for GSM)
- Jumper wires
- Micro USB cable

## Complete Wiring Diagram

```
                    ESP32 DEV MODULE
                 ┌──────────────────────┐
                 │                      │
    MFRC522 VCC ─┤ 3.3V            GND ├─ Common GND
                 │                      │
   MFRC522 SDA ──┤ GPIO 5      GPIO 25 ├── Green LED (+) ── 220Ω ── GND
                 │                      │
   MFRC522 SCK ──┤ GPIO 18     GPIO 26 ├── Red LED (+) ──── 220Ω ── GND
                 │                      │
  MFRC522 MOSI ──┤ GPIO 23     GPIO 27 ├── Buzzer (+) ───────────── GND
                 │                      │
  MFRC522 MISO ──┤ GPIO 19     GPIO 16 ├── SIM800L RXD
                 │                      │
   MFRC522 RST ──┤ GPIO 4      GPIO 17 ├── SIM800L TXD
                 │                      │
                 │               5V/VIN ├── SIM800L VCC (if V2 with regulator)
                 │                      │
                 └──────────────────────┘
```

## Pin Reference Table

| ESP32 Pin | Component     | Function        |
|-----------|---------------|-----------------|
| 3.3V      | MFRC522 VCC   | RFID Power      |
| GND       | Common        | Ground          |
| GPIO 5    | MFRC522 SDA   | SPI SS          |
| GPIO 18   | MFRC522 SCK   | SPI Clock       |
| GPIO 23   | MFRC522 MOSI  | SPI Data Out    |
| GPIO 19   | MFRC522 MISO  | SPI Data In     |
| GPIO 4    | MFRC522 RST   | RFID Reset      |
| GPIO 16   | SIM800L RXD   | GSM UART TX     |
| GPIO 17   | SIM800L TXD   | GSM UART RX     |
| GPIO 25   | Green LED     | Success         |
| GPIO 26   | Red LED       | Error           |
| GPIO 27   | Buzzer        | Audio Alert     |
| 5V/VIN    | SIM800L VCC   | GSM Power       |

## SIM800L V2 Power Notes

⚠️ **IMPORTANT**: SIM800L requires stable power!

- SIM800L V2 has onboard voltage regulator (accepts 5V)
- Peak current during transmission: up to 2A
- Use dedicated power supply if ESP32 USB can't handle it
- Add 1000µF capacitor near SIM800L VCC for stability

```
Power Options:
1. ESP32 5V pin (if USB power is strong enough)
2. Separate 5V 2A power supply (recommended)
3. 3.7V LiPo battery directly to SIM800L (bypass regulator)
```

## LED & Buzzer Feedback

| Event              | Green LED | Red LED | Buzzer        |
|--------------------|-----------|---------|---------------|
| Startup OK         | 2 blinks  | -       | 2 short beeps |
| Card Detected      | ON 250ms  | -       | 1 short beep  |
| Init Failed        | -         | Blinks  | Rapid beeps   |

## GSM Functions (Available)

```cpp
// Send SMS
sendSMS("+639123456789", "Hello from SmartGrid!");

// Get signal strength (0-31, 99=unknown)
int signal = getSignalStrength();
```

## Arduino IDE Setup

### 1. Install ESP32 Board
1. Open Arduino IDE
2. Go to `File > Preferences`
3. Add to "Additional Board Manager URLs":
   ```
   https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
   ```
4. Go to `Tools > Board > Boards Manager`
5. Search "ESP32" and install "ESP32 by Espressif Systems"

### 2. Install MFRC522 Library
1. Go to `Sketch > Include Library > Manage Libraries`
2. Search "MFRC522"
3. Install "MFRC522 by GithubCommunity" (version 1.4.10+)

### 3. Board Settings
- Board: "ESP32 Dev Module"
- Upload Speed: 921600
- CPU Frequency: 240MHz
- Flash Frequency: 80MHz
- Flash Mode: QIO
- Flash Size: 4MB
- Partition Scheme: Default 4MB with spiffs
- Port: (Select your COM port)

## Serial Monitor Output

### Successful Initialization
```
================================
  ESP32 RFID Scanner - Debug
  SmartGrid PH
================================

[INIT] Starting SPI... OK
[INIT] Starting MFRC522... OK
[INFO] Firmware Version: 0x92 (v2.0)
[INFO] Antenna gain set to MAX
[TEST] Running self-test... PASSED

[READY] Waiting for RFID card...
================================
```

### Card Read Output
```
========== CARD DETECTED ==========
[UID] A1B2C3D4
[UID HEX]  A1 B2 C3 D4
[UID DEC] 161 178 195 212
[SIZE] 4 bytes
[TYPE] MIFARE 1KB
[SAK] 0x08

[JSON] {"uid":"A1B2C3D4","type":"MIFARE 1KB","timestamp":12345}
====================================
```

## Troubleshooting

### MFRC522 Not Detected
- Check all wiring connections
- Ensure VCC is connected to 3.3V (NOT 5V!)
- Try shorter wires
- Check solder joints on MFRC522 module

### Inconsistent Reads
- Increase `READ_DELAY` value
- Check antenna connection on MFRC522
- Reduce distance between card and reader
- Avoid metal surfaces near the reader

### Upload Failed
- Hold BOOT button while uploading
- Check USB cable (data cable, not charge-only)
- Try different USB port
- Install CP210x or CH340 drivers

## Integration with SmartGrid PH

The scanner outputs JSON format for easy integration:
```json
{"uid":"A1B2C3D4","type":"MIFARE 1KB","timestamp":12345}
```

This can be read via Serial and sent to Firebase for user authentication.
