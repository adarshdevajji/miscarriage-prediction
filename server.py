from flask import Flask, request, jsonify
from twilio.rest import Client
import os
from dotenv import load_dotenv
from flask_cors import CORS
import logging
import random
from datetime import datetime, timedelta
import joblib
import numpy as np
import pandas as pd

# Configure logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

load_dotenv()

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# Initialize model and scaler as None
model = None
scaler = None

# CSV file path
CSV_FILE = 'synthetic_data.csv'

# Try to load the trained model and scaler
try:
    model = joblib.load('model.pkl')
    scaler = joblib.load('scaler.pkl')
    # Read feature names from CSV with semicolon separator
    df = pd.read_csv('miscarriageExtended.csv', sep=';')
    feature_names = df.columns.tolist()
    logger.info(f"Successfully loaded model and scaler")
    logger.info(f"Feature names from CSV: {feature_names}")
except Exception as e:
    logger.warning(f"Could not load model or scaler: {str(e)}")
    logger.warning("Server will run without prediction capabilities")

# Twilio configuration
account_sid = os.getenv('TWILIO_ACCOUNT_SID')
auth_token = os.getenv('TWILIO_AUTH_TOKEN')
twilio_phone_number = os.getenv('TWILIO_PHONE_NUMBER')

# Make Twilio optional
if not all([account_sid, auth_token, twilio_phone_number]):
    logger.warning("Missing Twilio credentials in environment variables")
    logger.warning("SMS notifications will be disabled")
    client = None
else:
    client = Client(account_sid, auth_token)

def ensure_csv_exists():
    """Ensure the CSV file exists with proper headers"""
    try:
        if not os.path.exists(CSV_FILE):
            headers = [
                "Age", "BMI", "Nmisc", "Biking", "Walking", "Sitting",
                "Location", "temp", "bpm", "stress", "bp", "Alcohol Consumption",
                "timestamp"
            ]
            # Create new DataFrame with headers
            df = pd.DataFrame(columns=headers)
            # Save with explicit separator and encoding
            df.to_csv(CSV_FILE, index=False, sep=';', encoding='utf-8')
            logger.info(f"Created new CSV file with headers: {headers}")
        else:
            # Verify existing file format
            try:
                df = pd.read_csv(CSV_FILE, sep=';', encoding='utf-8')
                logger.info(f"Verified existing CSV file. Shape: {df.shape}")
            except Exception as e:
                logger.error(f"Error reading existing CSV file: {str(e)}")
                # Backup corrupted file
                if os.path.exists(CSV_FILE):
                    backup_file = f"{CSV_FILE}.backup"
                    os.rename(CSV_FILE, backup_file)
                    logger.info(f"Backed up corrupted file to {backup_file}")
                # Create new file
                headers = [
                    "Age", "BMI", "Nmisc", "Biking", "Walking", "Sitting",
                    "Location", "temp", "bpm", "stress", "bp", "Alcohol Consumption",
                    "timestamp"
                ]
                df = pd.DataFrame(columns=headers)
                df.to_csv(CSV_FILE, index=False, sep=';', encoding='utf-8')
                logger.info("Created new CSV file after corruption")
    except Exception as e:
        logger.error(f"Error in ensure_csv_exists: {str(e)}")
        raise

def generate_synthetic_data():
    try:
        logger.info("Starting to generate synthetic data...")
        ensure_csv_exists()  # Ensure CSV file exists
        
        # Get current timestamp with minute precision
        current_time = datetime.now().replace(second=0, microsecond=0)
        
        # Random activity data (Biking, Walking, Sitting)
        activities = [0, 0, 0]
        activity_idx = np.random.randint(0, 3)
        activities[activity_idx] = 1
        is_active = activities[0] or activities[1]  # True if Biking or Walking

        # Heart rate varies based on activity and time of day
        hour = current_time.hour
        if is_active:
            bpm = float(np.random.uniform(90, 140))  # Higher range for active state
        else:
            bpm = float(np.random.uniform(60, 100))  # Normal resting range

        # Generate synthetic data with correct feature names and time-based variations
        data = {
            "Age": int(np.random.randint(21, 35)),  # Typical pregnancy age range
            "BMI": float(np.random.uniform(14,18)),  # Normal to overweight range
            "Nmisc": int(np.random.choice([0, 1, 2, 3], p=[0.7, 0.2, 0.08, 0.02])),
            "Biking": int(activities[0]),
            "Walking": int(activities[1]),
            "Sitting": int(activities[2]),
            "Location": int(np.random.randint(1, 5)),
            "temp": float(np.random.uniform(36.1, 37.2)),  # Normal body temperature range
            "bpm": bpm,
            "stress": int(np.random.randint(0, 3)),
            "bp": int(np.random.randint(0, 3)),
            "Alcohol Consumption": float(np.random.uniform(0, 300)),  # More realistic range
            "timestamp": current_time.isoformat()
        }

        logger.info(f"Generated data for timestamp {current_time}: {data}")

        # Save data to CSV
        try:
            # Create DataFrame
            df = pd.DataFrame([data])
            logger.info(f"Created DataFrame: {df}")
            
            # Check if file exists
            file_exists = os.path.exists(CSV_FILE)
            logger.info(f"CSV file exists: {file_exists}")
            
            # Save to CSV with explicit separator and encoding
            df.to_csv(CSV_FILE, mode='a', header=not file_exists, index=False, sep=';', encoding='utf-8')
            
            # Verify data was saved
            if os.path.exists(CSV_FILE):
                saved_df = pd.read_csv(CSV_FILE, sep=';', encoding='utf-8')
                logger.info(f"Verified saved data. Total rows: {len(saved_df)}")
                logger.info(f"Last saved row: {saved_df.iloc[-1].to_dict()}")
            else:
                logger.error("CSV file not found after saving!")
                
        except Exception as e:
            logger.error(f"Error saving data to CSV: {str(e)}")
            raise

        return data
    except Exception as e:
        logger.error(f"Error generating synthetic data: {str(e)}")
        raise


    if risk_level == 1:
        return f"""URGENT: High Risk Alert

Dear {user_name},

We've detected a high-risk condition in your recent health data. This requires immediate attention.

Please:
1. Contact your healthcare provider immediately
2. Monitor your symptoms closely
3. Rest and avoid strenuous activities
4. Stay hydrated

Your health is our priority. Take care!

Best regards,
WombWatch Team"""
    else:
        return None  # Return None for low risk to indicate no message should be sent

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'ok'})

@app.route('/synthetic-data', methods=['GET'])
def get_synthetic_data():
    try:
        logger.info("Generating new synthetic data...")
        data = generate_synthetic_data()
        logger.info(f"Successfully generated data: {data}")
        return jsonify(data)
    except Exception as e:
        logger.error(f"Error generating synthetic data: {str(e)}", exc_info=True)
        return jsonify({'error': str(e)}), 500

def generate_initial_data():
    """Generate initial data points for the application"""
    try:
        logger.info("Generating initial data points...")
        ensure_csv_exists()
        
        # Generate 10 data points with timestamps spread over the last hour
        current_time = datetime.now()
        data_points = []
        
        for i in range(10):
            # Create timestamp for each point (spread over last hour)
            point_time = current_time - timedelta(minutes=(9-i))
            point_time = point_time.replace(second=0, microsecond=0)
            
            # Random activity data
            activities = [0, 0, 0]
            activity_idx = np.random.randint(0, 3)
            activities[activity_idx] = 1
            is_active = activities[0] or activities[1]

            # Heart rate varies based on activity and time of day
            hour = point_time.hour
            # if 6 <= hour < 12:  # Morning
            #     bpm = float(np.random.uniform(70, 90)) if is_active else float(np.random.uniform(60, 75))
            # elif 12 <= hour < 18:  # Afternoon
            #     bpm = float(np.random.uniform(75, 95)) if is_active else float(np.random.uniform(65, 80))
            # else:  # Evening/Night
            #     bpm = float(np.random.uniform(65, 85)) if is_active else float(np.random.uniform(55, 70))
            bpm = float(np.random.uniform(120, 240));

            data = {
                "Age": int(np.random.randint(21, 35)),
                "BMI": float(np.random.uniform(18, 30)),
                "Nmisc": int(np.random.choice([0, 1, 2, 3], p=[0.7, 0.2, 0.08, 0.02])),
                "Biking": int(activities[0]),
                "Walking": int(activities[1]),
                "Sitting": int(activities[2]),
                "Location": int(np.random.randint(1, 5)),
                "temp": float(np.random.uniform(36.1, 37.2)),
                "bpm": bpm,
                "stress": int(np.random.randint(0, 3)),
                "bp": int(np.random.randint(0, 3)),
                "Alcohol Consumption": float(np.random.uniform(0, 600)),
                "timestamp": point_time.isoformat()
            }
            data_points.append(data)

        # Save all data points to CSV
        df = pd.DataFrame(data_points)
        df.to_csv(CSV_FILE, index=False, sep=';', encoding='utf-8')
        logger.info(f"Generated and saved {len(data_points)} initial data points")
        
    except Exception as e:
        logger.error(f"Error generating initial data: {str(e)}")
        raise

@app.route('/historical-data', methods=['GET'])
def get_historical_data():
    try:
        logger.info("Fetching historical data...")
        ensure_csv_exists()  # Ensure CSV file exists
        
        # If CSV is empty, generate initial data
        if os.path.exists(CSV_FILE):
            df = pd.read_csv(CSV_FILE, sep=';', encoding='utf-8')
            if df.empty:
                generate_initial_data()
        
        # Read the last 10 data points from the CSV file
        try:
            if not os.path.exists(CSV_FILE):
                logger.error(f"CSV file {CSV_FILE} does not exist!")
                return jsonify([])
                
            # Read CSV with explicit separator and encoding
            df = pd.read_csv(CSV_FILE, sep=';', encoding='utf-8')
            logger.info(f"Read CSV file. Shape: {df.shape}")
            
            if df.empty:
                logger.warning("No historical data available")
                return jsonify([])
                
            # Sort by timestamp and get last 10 entries
            df['timestamp'] = pd.to_datetime(df['timestamp'])
            df = df.sort_values('timestamp', ascending=False).head(10)
            df = df.sort_values('timestamp', ascending=True)  # Sort back to ascending for display
            logger.info(f"Retrieved {len(df)} historical data points")
            
            # Convert DataFrame to list of dictionaries
            records = df.to_dict('records')
            
            # Ensure all numeric values are properly formatted
            for record in records:
                for key, value in record.items():
                    if isinstance(value, (np.int64, np.float64)):
                        record[key] = float(value)
                    elif isinstance(value, pd.Timestamp):
                        record[key] = value.isoformat()
            
            logger.info(f"Historical data: {records}")
            return jsonify(records)
        except FileNotFoundError:
            logger.error(f"{CSV_FILE} not found")
            return jsonify([])
        except Exception as e:
            logger.error(f"Error reading CSV: {str(e)}")
            return jsonify([])
    except Exception as e:
        logger.error(f"Error in get_historical_data: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/predict', methods=['POST'])
def predict():
    if model is None or scaler is None:
        logger.warning("Prediction attempted but model/scaler not available")
        return jsonify({'error': 'Prediction model not available'}), 503
        
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No data provided'}), 400
            
        logger.debug(f"Received prediction request: {data}")
        
        try:
            # Map input data to match training data format
            input_data = pd.DataFrame([{
                'Age': float(data.get('Age', 0)),
                'BMI': float(data.get('BMI', 0)),
                'Nmisc': int(data.get('Nmisc', 0)),
                'Biking': int(data.get('Biking', 0)),
                'Walking': int(data.get('Walking', 0)),
                'Sitting': int(data.get('Sitting', 0)),
                'Location': int(data.get('Location', 0)),
                'temp': float(data.get('temp', 0)),
                'bpm': float(data.get('bpm', 0)),
                'stress': int(data.get('stress', 0)),
                'bp': int(data.get('bp', 0)),
                'Alcohol Consumption': float(data.get('Alcohol Consumption', 0))
            }])
            
            # Log the data types and values for debugging
            logger.debug(f"Input data types: {input_data.dtypes}")
            logger.debug(f"Input data values: {input_data.to_dict('records')[0]}")
            
            # Validate data
            if input_data.isnull().any().any():
                logger.error("Data contains null values")
                return jsonify({'error': 'Invalid data: contains null values'}), 400
                
            # Ensure all numeric columns are float type
            numeric_columns = ["Age", "BMI", "temp", "bpm", "Alcohol Consumption"]
            for col in numeric_columns:
                input_data[col] = input_data[col].astype(float)
            
            # Normalize the numerical features
            try:
                normalized_data = input_data.copy()
                normalized_data[numeric_columns] = scaler.transform(input_data[numeric_columns])
                logger.debug(f"Normalized data: {normalized_data[numeric_columns].to_dict('records')[0]}")
            except Exception as e:
                logger.error(f"Error during normalization: {str(e)}")
                logger.error(f"Data shape: {input_data.shape}")
                return jsonify({'error': f'Error normalizing data: {str(e)}'}), 500
            
            # Make prediction
            try:
                prediction = model.predict(normalized_data)[0]
                prediction_proba = model.predict_proba(normalized_data)[0]
                logger.info(f"Prediction result: {prediction} (probabilities: {prediction_proba})")
                
                # Calculate risk level based on probability
                risk_level = 1 if prediction_proba[1] > 0.5 else 0  # Lower threshold to 0.5
                
                return jsonify({
                    'prediction': int(prediction),
                    'probability': float(prediction_proba[1]),
                    'confidence': float(max(prediction_proba)),
                    'risk_level': risk_level,
                    'risk_factors': {
                        'high_bpm': float(data.get('bpm', 0)) > 100,
                        'high_stress': int(data.get('stress', 0)) > 1,
                        'high_alcohol': float(data.get('Alcohol Consumption', 0)) > 300,
                        'abnormal_temp': float(data.get('temp', 0)) > 37.5
                    }
                })
                
            except Exception as e:
                logger.error(f"Error making prediction: {str(e)}")
                return jsonify({'error': f'Error making prediction: {str(e)}'}), 500
            
        except ValueError as ve:
            logger.error(f"Value error in data processing: {str(ve)}")
            return jsonify({'error': f'Invalid data format: {str(ve)}'}), 400
        except Exception as e:
            logger.error(f"Error processing input data: {str(e)}")
            return jsonify({'error': f'Error processing data: {str(e)}'}), 500
            
    except Exception as e:
        logger.error(f"Error in prediction endpoint: {str(e)}", exc_info=True)
        return jsonify({'error': str(e)}), 500

@app.route('/send-sms', methods=['POST'])
def send_sms():
    if client is None:
        return jsonify({'error': 'SMS notifications are disabled'}), 503
        
    try:
        logger.debug(f"Received request: {request.json}")
        data = request.json
        mobile_number = data.get('mobileNumber')
        user_name = data.get('userName')
        risk_level = data.get('riskLevel', 0)  # Default to low risk if not specified

        if not mobile_number or not user_name:
            logger.error(f"Missing parameters: mobile_number={mobile_number}, user_name={user_name}")
            return jsonify({'error': 'Missing required parameters'}), 400

        # Only send SMS if risk level is high (1)
        if risk_level == 1:
            message_body = f"""URGENT: High Risk Alert

Dear {user_name},

We've detected a high-risk condition in your recent health data. This requires immediate attention.

Please:
1. Contact your healthcare provider immediately
2. Monitor your symptoms closely
3. Rest and avoid strenuous activities
4. Stay hydrated

Your health is our priority. Take care!

Best regards,
WombWatch Team"""

            logger.info(f"Sending high-risk SMS to {mobile_number} for user {user_name}")
            
            message = client.messages.create(
                body=message_body,
                from_=twilio_phone_number,
                to=mobile_number
            )

            logger.info(f"SMS sent successfully: {message.sid}")
            return jsonify({'success': True, 'message_sid': message.sid})
        else:
            logger.info(f"No SMS sent - risk level is low for user {user_name}")
            return jsonify({'success': True, 'message': 'No SMS sent - risk level is low'})

    except Exception as e:
        logger.error(f"Error sending SMS: {str(e)}", exc_info=True)
        return jsonify({'error': str(e)}), 500

@app.route('/test', methods=['GET'])
def test_connection():
    return jsonify({'status': 'Server is running'})

if __name__ == '__main__':
    logger.info("Starting server...")
    # Generate initial data when server starts
    try:
        generate_initial_data()
    except Exception as e:
        logger.error(f"Failed to generate initial data: {str(e)}")
    app.run(host='0.0.0.0', port=5001, debug=True) 