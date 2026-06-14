import os
import time
import random
import csv
from datetime import datetime, timedelta

# Configurations
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
OUTPUTS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "outputs")
CSV_PATH = os.path.join(DATA_DIR, "bin_history.csv")
REPORT_PATH = os.path.join(OUTPUTS_DIR, "waste_report.html")

TOTAL_BIN_HEIGHT = 50.0  # cm
EMPTY_DISTANCE = 45.0    # cm (Empty bin)
FULL_DISTANCE = 5.0      # cm (Full bin)
FULL_THRESHOLD = 90.0    # %

# Ensure directories exist
os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(OUTPUTS_DIR, exist_ok=True)

def generate_mock_reading(distance_modifier=None):
    """
    Generate a single realistic sensor reading.
    Optionally pass distance_modifier to force empty, medium, full states.
    """
    if distance_modifier == "empty":
        distance = random.uniform(40.0, EMPTY_DISTANCE)
    elif distance_modifier == "half":
        distance = random.uniform(20.0, 30.0)
    elif distance_modifier == "full":
        distance = random.uniform(FULL_DISTANCE, 7.5)
    else:
        # Random normal walk simulation
        distance = random.uniform(FULL_DISTANCE - 1.0, EMPTY_DISTANCE + 2.0)
        distance = max(FULL_DISTANCE, min(distance, EMPTY_DISTANCE))
    
    # Calculate percentage
    percentage = ((EMPTY_DISTANCE - distance) / (EMPTY_DISTANCE - FULL_DISTANCE)) * 100.0
    percentage = max(0.0, min(percentage, 100.0))
    
    # Status and Alert logic
    if percentage >= FULL_THRESHOLD:
        status = "FULL"
        alert = "TRIGGERED"
    elif percentage >= 50.0:
        status = "HALF-FULL"
        alert = "NORMAL"
    else:
        status = "EMPTY"
        alert = "NORMAL"
        
    return {
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "distance": round(distance, 1),
        "fill_percentage": round(percentage, 1),
        "status": status,
        "alert": alert
    }

def init_csv():
    """Create CSV file with headers if it doesn't exist."""
    if not os.path.exists(CSV_PATH) or os.path.getsize(CSV_PATH) == 0:
        with open(CSV_PATH, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["Timestamp", "Distance (cm)", "Fill Percentage (%)", "Status", "Alert"])
        print(f"[CSV] Initialized new database file: {CSV_PATH}")

def append_to_csv(data):
    """Append a row of reading to the CSV file."""
    with open(CSV_PATH, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow([data["timestamp"], data["distance"], data["fill_percentage"], data["status"], data["alert"]])

def generate_historical_data(days=3):
    """Prefills the CSV with historical data points for realistic charts."""
    init_csv()
    
    # Read existing row count to see if we already have historical points
    row_count = 0
    with open(CSV_PATH, "r", encoding="utf-8") as f:
        row_count = sum(1 for _ in f)
        
    if row_count > 10:
        print("[CSV] Historical data already exists. Skipping prefill.")
        return
        
    print(f"[CSV] Generating {days} days of historical telemetry points...")
    start_time = datetime.now() - timedelta(days=days)
    current_time = start_time
    
    # Simulate gradual filling and emptying of the bin
    current_fill_state = 10.0  # starts empty-ish
    
    with open(CSV_PATH, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        
        while current_time < datetime.now():
            # Linear walk with some random noise to simulate waste dumping
            dump = random.choices([0.0, 1.5, 5.0, -40.0], weights=[50, 40, 8, 2])[0]
            current_fill_state += dump
            if current_fill_state < 0.0:
                current_fill_state = 0.0
            if current_fill_state > 100.0:
                current_fill_state = 100.0
                
            # Calculate corresponding distance
            distance = EMPTY_DISTANCE - ((current_fill_state / 100.0) * (EMPTY_DISTANCE - FULL_DISTANCE))
            distance = max(FULL_DISTANCE, min(distance, EMPTY_DISTANCE))
            
            # Status and alerts
            if current_fill_state >= FULL_THRESHOLD:
                status = "FULL"
                alert = "TRIGGERED"
            elif current_fill_state >= 50.0:
                status = "HALF-FULL"
                alert = "NORMAL"
            else:
                status = "EMPTY"
                alert = "NORMAL"
                
            writer.writerow([
                current_time.strftime("%Y-%m-%d %H:%M:%S"),
                round(distance, 1),
                round(current_fill_state, 1),
                status,
                alert
            ])
            # Move forward 1 hour
            current_time += timedelta(hours=1)
            
    print(f"[CSV] Added historical data points to: {CSV_PATH}")

def compile_html_report():
    """Generates a beautiful summary HTML status report of the bin history."""
    if not os.path.exists(CSV_PATH):
        print("[Error] CSV data file does not exist. Cannot generate report.")
        return
        
    readings = []
    with open(CSV_PATH, "r", encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader)
        for row in reader:
            if row:
                readings.append(row)
                
    if not readings:
        print("[Warning] No data found in CSV log.")
        return

    # Calculate statistics
    total_samples = len(readings)
    percentages = [float(r[2]) for r in readings]
    avg_fill = sum(percentages) / total_samples
    max_fill = max(percentages)
    min_fill = min(percentages)
    
    alert_count = sum(1 for r in readings if r[4] == "TRIGGERED")
    latest = readings[-1]
    
    html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Smart Waste Bin Status Report</title>
    <style>
        body {{
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background-color: #f3f4f6;
            color: #1f2937;
            padding: 40px;
            margin: 0;
        }}
        .report-card {{
            background: #ffffff;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
            max-width: 850px;
            margin: 0 auto;
            padding: 30px;
            border-top: 8px solid #0d9488;
        }}
        h1 {{
            color: #0f172a;
            margin-top: 0;
            font-size: 28px;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 15px;
        }}
        .grid {{
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 20px;
            margin: 25px 0;
        }}
        .stat-box {{
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 15px;
            text-align: center;
        }}
        .stat-label {{
            font-size: 12px;
            color: #64748b;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }}
        .stat-val {{
            font-size: 22px;
            font-weight: bold;
            color: #0f172a;
            margin-top: 5px;
        }}
        .stat-val.alert {{
            color: #ef4444;
        }}
        table {{
            width: 100%;
            border-collapse: collapse;
            margin-top: 25px;
        }}
        th, td {{
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e2e8f0;
        }}
        th {{
            background-color: #f8fafc;
            color: #475569;
            font-weight: 600;
        }}
        .status-badge {{
            padding: 4px 8px;
            border-radius: 9999px;
            font-size: 11px;
            font-weight: 700;
        }}
        .status-badge.full {{ background: #fee2e2; color: #ef4444; }}
        .status-badge.half {{ background: #fef3c7; color: #d97706; }}
        .status-badge.empty {{ background: #ccfbf1; color: #0d9488; }}
        
        .footer {{
            text-align: center;
            font-size: 12px;
            color: #94a3b8;
            margin-top: 40px;
            border-top: 1px solid #e2e8f0;
            padding-top: 15px;
        }}
        @media print {{
            body {{ background: white; padding: 0; }}
            .report-card {{ box-shadow: none; border: none; max-width: 100%; }}
        }}
    </style>
</head>
<body>
    <div class="report-card">
        <h1>Smart Waste Bin - Operational Analysis Report</h1>
        <p><strong>Generated On:</strong> {datetime.now().strftime("%Y-%m-%d %H:%M:%S")}</p>
        
        <div class="grid">
            <div class="stat-box">
                <div class="stat-label">Latest Fill Level</div>
                <div class="stat-val">{latest[2]}%</div>
            </div>
            <div class="stat-box">
                <div class="stat-label">Average Fill</div>
                <div class="stat-val">{round(avg_fill, 1)}%</div>
            </div>
            <div class="stat-box">
                <div class="stat-label">Alert Count</div>
                <div class="stat-val alert">{alert_count}</div>
            </div>
            <div class="stat-box">
                <div class="stat-label">Total Data Points</div>
                <div class="stat-val">{total_samples}</div>
            </div>
        </div>

        <h2>Latest Operational Readings (Top 10)</h2>
        <table>
            <thead>
                <tr>
                    <th>Timestamp</th>
                    <th>Distance (cm)</th>
                    <th>Fill Percentage</th>
                    <th>Status</th>
                    <th>Alert Status</th>
                </tr>
            </thead>
            <tbody>
        """
    
    # List top 10 most recent readings
    for r in reversed(readings[-10:]):
        badge_class = "empty"
        if r[3] == "FULL":
            badge_class = "full"
        elif r[3] == "HALF-FULL":
            badge_class = "half"
            
        alert_badge = f'<span class="status-badge full">{r[4]}</span>' if r[4] == "TRIGGERED" else f'<span class="status-badge empty">{r[4]}</span>'
        
        html_content += f"""
                <tr>
                    <td>{r[0]}</td>
                    <td>{r[1]} cm</td>
                    <td>{r[2]}%</td>
                    <td><span class="status-badge {badge_class}">{r[3]}</span></td>
                    <td>{alert_badge}</td>
                </tr>"""

    html_content += """
            </tbody>
        </table>
        
        <div class="footer">
            Smart Cities Initiative - Automated Waste Level Log report. Open this page in Google Chrome and press Ctrl+P to save as PDF.
        </div>
    </div>
</body>
</html>
"""

    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        f.write(html_content)
    print(f"[HTML Report] Compiled beautiful status summary at: {REPORT_PATH}")

if __name__ == "__main__":
    print("--- Starting Bin Level Telemetry Simulator ---")
    generate_historical_data(days=3)
    
    # Generate 1 new reading
    new_reading = generate_mock_reading()
    append_to_csv(new_reading)
    print(f"[Simulator] Added new real-time record: {new_reading}")
    
    # Compile the status report
    compile_html_report()
