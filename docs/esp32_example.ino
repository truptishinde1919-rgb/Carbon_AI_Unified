// Minimal ESP32 sketch: POST real sensor readings to the Carbon-AI backend.
// Replace readVoltage()/readCurrent() with your ADC / INA219 code. Do NOT send simulated numbers.
#include <WiFi.h>
#include <HTTPClient.h>
const char* SSID = "YOUR_WIFI"; const char* PASS = "YOUR_PASS";
const char* URL = "https://YOUR-API.onrender.com/api/telemetry/hardware";
const char* TOKEN = "YOUR_HARDWARE_TOKEN";
float readVoltage() { return 0.0; }  // TODO: real measurement
float readCurrent() { return 0.0; }  // TODO: real measurement
void setup() { Serial.begin(115200); WiFi.begin(SSID, PASS); while (WiFi.status() != WL_CONNECTED) delay(300); }
void loop() {
  HTTPClient http; http.begin(URL); http.addHeader("Content-Type", "application/json"); http.addHeader("x-device-token", TOKEN);
  String body = String("{\"voltage_v\":") + readVoltage() + ",\"current_a\":" + readCurrent() + ",\"device_id\":\"esp32-01\"}";
  http.POST(body); http.end(); delay(500);
}
