import pandas as pd
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score

# Load dataset
df = pd.read_csv("miscarriageExtended.csv", delimiter=";")

# Fix incorrect column names
df["BMI"] = df["BMI"].str.replace(",", ".").astype("float64")
df.rename(columns={"Binking": "Biking", "Drinving": "Driving", "Alcohol Comsumption": "Alcohol Consumption"}, inplace=True)
df.drop("Activity", axis=1, inplace=True)

# Define target and features
target_column = 'Miscarriage/ No Miscarriage'
features = df.columns.difference([target_column])

# Drop unwanted columns
df.drop_duplicates(inplace=True)
df.drop(["Driving", "Drunk"], axis=1, inplace=True)

# Define input (X) and output (y)
X = df.drop(target_column, axis=1)
y = df[target_column]

# Split dataset
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, stratify=y, random_state=42)

# Normalize selected columns
scaler = StandardScaler()
columns_to_normalize = ["Age", "BMI", "temp", "bpm", "Alcohol Consumption"]

X_train[columns_to_normalize] = scaler.fit_transform(X_train[columns_to_normalize].astype(float))
X_test[columns_to_normalize] = scaler.transform(X_test[columns_to_normalize].astype(float))

# Save the trained scaler
joblib.dump(scaler, 'scaler.pkl')

# Train Random Forest model
random_forest = RandomForestClassifier(n_estimators=100, random_state=42)
random_forest.fit(X_train, y_train)

# Save the trained model
joblib.dump(random_forest, 'model.pkl')
print("Training completed. Model and scaler saved successfully.")
