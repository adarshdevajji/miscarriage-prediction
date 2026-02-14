import { useAuth, useUser } from '@clerk/clerk-expo';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Dimensions,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { Databases, Query } from 'react-native-appwrite';
import { BarChart, LineChart, PieChart } from 'react-native-chart-kit';
import {
    client,
    COLLECTION_ID,
    DATABASE_ID,
} from '../lib/appwrite';

// Replace this with your computer's IP address
const API_URL = 'http://192.168.31.231:5001'; // Make sure to include the port number
const screenWidth = Dimensions.get('window').width;

const databases = new Databases(client);

interface HealthData {
  Age: number;
  Nmisc: number;
  Biking: number;
  Walking: number;
  Sitting: number;
  Location: number;
  temp: number;
  bpm: number;
  stress: number;
  bp: number;
  'Alcohol Consumption': number;
  timestamp: string;
  userId: string;
  pregnancyMonth: number;
  mobileNumber: string;
  BMI: number;
  createdAt: string;
}

const chartConfig = {
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  color: (opacity = 1) => `rgba(255, 105, 180, ${opacity})`,
  strokeWidth: 2,
  barPercentage: 0.5,
  useShadowColorFromDataset: false,
  propsForDots: {
    r: '4',
    strokeWidth: '2',
    stroke: '#ff69b4'
  },
  propsForBackgroundLines: {
    stroke: '#f0f0f0',
    strokeWidth: 1,
  },
  propsForLabels: {
    fontSize: 10,
    fontWeight: '500',
    color: '#666',
    rotation: 45,
  },
  decimalPlaces: 0,
  formatYLabel: (yLabel: string) => Math.round(Number(yLabel)).toString(),
};

const Metric = ({ title, value }: { title: string; value: string }) => (
  <View style={styles.metric}>
    <Text style={styles.metricTitle}>{title}</Text>
    <Text style={styles.metricValue}>{value}</Text>
  </View>
);

export default function Dashboard() {
  const { signOut } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [latestData, setLatestData] = useState<HealthData | null>(null);
  const [prediction, setPrediction] = useState<number | null>(null);
  const [healthData, setHealthData] = useState<HealthData[]>([]);
  const [pregnancyWeek, setPregnancyWeek] = useState<number | null>(null);
  const [totalWeeks, setTotalWeeks] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [timestamps, setTimestamps] = useState<string[]>([]);
  const [bpmData, setBpmData] = useState<number[]>([]);
  const [stressData, setStressData] = useState<number[]>([]);
  const [alcoholData, setAlcoholData] = useState<number[]>([]);
  const [tempData, setTempData] = useState<number[]>([]);
  const [signingOut, setSigningOut] = useState(false);
  const [pregnancyMonth, setPregnancyMonth] = useState<number>(0);
  const [isInitialMount, setIsInitialMount] = useState(true);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Format timestamp for display
  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false // Use 24-hour format
    });
  };

  const processChartData = (data: HealthData[]) => {
    // Group data by half-hour intervals
    const groupedData = data.reduce((acc: { [key: string]: any[] }, item) => {
      const timeKey = formatTimestamp(item.timestamp);
      if (!acc[timeKey]) {
        acc[timeKey] = [];
      }
      acc[timeKey].push(item);
      return acc;
    }, {});

    // Calculate averages for each interval
    const timestamps: string[] = [];
    const bpmData: number[] = [];
    const stressData: number[] = [];
    const alcoholData: number[] = [];
    const tempData: number[] = [];

    Object.entries(groupedData).forEach(([timeKey, items]) => {
      timestamps.push(timeKey);
      bpmData.push(items.reduce((sum, item) => sum + Number(item.bpm), 0) / items.length);
      stressData.push(items.reduce((sum, item) => sum + Number(item.stress), 0) / items.length);
      alcoholData.push(items.reduce((sum, item) => sum + Number(item['Alcohol Consumption']), 0) / items.length);
      tempData.push(items.reduce((sum, item) => sum + Number(item.temp), 0) / items.length);
    });

    return { timestamps, bpmData, stressData, alcoholData, tempData };
  };

  const handleLogout = async () => {
    try {
      setSigningOut(true);
      await signOut();
      router.replace('/sign-in');
    } catch (error: any) {
      console.error('Logout error:', error);
      Alert.alert('Logout Failed', error.message || 'Something went wrong');
    } finally {
      setSigningOut(false);
    }
  };

  const fetchHealthData = async () => {
    try {
      setLoading(true);
      console.log('Starting to fetch health data...');

      // First test server connection
      console.log('Testing server connection...');
      const testResponse = await fetch(`${API_URL}/test`);
      if (!testResponse.ok) {
        throw new Error(`Server test failed: ${testResponse.status}`);
      }
      console.log('Server connection test successful');

      // Then fetch health data
      console.log('Fetching latest health data...');
      const response = await fetch(`${API_URL}/synthetic-data`);
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Error response from server:', errorData);
        throw new Error(errorData.error || `Failed to fetch health data: ${response.status}`);
      }
      const data = await response.json();
      console.log('Latest health data received:', data);
      
      if (!data) {
        console.error('No data received from server');
        throw new Error('No data received from server');
      }
      
      setLatestData(data);
      console.log('Latest data set in state');
      
      // Fetch historical data for charts
      console.log('Fetching historical data...');
      const historicalResponse = await fetch(`${API_URL}/historical-data`);
      if (historicalResponse.ok) {
        const historicalData = await historicalResponse.json();
        console.log('Historical data received:', historicalData);
        
        if (Array.isArray(historicalData) && historicalData.length > 0) {
          // Sort data by timestamp
          const sortedData = historicalData.sort((a: HealthData, b: HealthData) => 
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          );
          
          // Update state with sorted data
          setHealthData(sortedData);
          
          // Extract data for charts
          const newTimestamps = sortedData.map((item: HealthData) => formatTimestamp(item.timestamp));
          const newBpmData = sortedData.map((item: HealthData) => Number(item.bpm));
          const newStressData = sortedData.map((item: HealthData) => Number(item.stress));
          const newAlcoholData = sortedData.map((item: HealthData) => Number(item['Alcohol Consumption']));
          const newTempData = sortedData.map((item: HealthData) => Number(item.temp));
          
          console.log('Processed chart data:', {
            timestamps: newTimestamps,
            bpmData: newBpmData,
            stressData: newStressData,
            alcoholData: newAlcoholData,
            tempData: newTempData
          });
          
          setTimestamps(newTimestamps);
          setBpmData(newBpmData);
          setStressData(newStressData);
          setAlcoholData(newAlcoholData);
          setTempData(newTempData);
        } else {
          console.warn('No historical data available or invalid format');
          // Clear existing data if no new data is available
          setHealthData([]);
          setTimestamps([]);
          setBpmData([]);
          setStressData([]);
          setAlcoholData([]);
          setTempData([]);
        }
      } else {
        const errorData = await historicalResponse.json();
        console.error('Failed to fetch historical data:', {
          status: historicalResponse.status,
          error: errorData
        });
      }

      // Make prediction
      console.log('Making prediction with data:', data);
      const predictionResponse = await fetch(`${API_URL}/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!predictionResponse.ok) {
        const errorData = await predictionResponse.json();
        console.error('Prediction error:', errorData);
        throw new Error(errorData.error || `Failed to get prediction: ${predictionResponse.status}`);
      }

      const predictionData = await predictionResponse.json();
      console.log('Prediction result:', predictionData);
      setPrediction(predictionData.prediction);

      // Send SMS notification only if high risk is detected
      if (predictionData.prediction === 1 && predictionData.risk_level === 1) {
        try {
          console.log('Sending high-risk SMS notification...');
          const smsResponse = await fetch(`${API_URL}/send-sms`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              mobileNumber: user?.primaryPhoneNumber?.phoneNumber || '',
              userName: user?.fullName || 'User',
              riskLevel: predictionData.risk_level
            }),
          });

          if (!smsResponse.ok) {
            const errorData = await smsResponse.json();
            console.warn('Failed to send SMS:', errorData.error || smsResponse.status);
          } else {
            console.log('High-risk SMS notification sent successfully');
            // Show alert to user about the high-risk condition
            Alert.alert(
              'High Risk Alert',
              'A high-risk condition has been detected. An SMS notification has been sent to your registered phone number. Please contact your healthcare provider immediately.',
              [{ text: 'OK' }]
            );
          }
        } catch (smsError: any) {
          console.warn('Error sending SMS:', smsError.message);
          Alert.alert(
            'SMS Notification Error',
            'Failed to send SMS notification. Please ensure your phone number is correctly registered in your profile.',
            [{ text: 'OK' }]
          );
        }
      } else {
        console.log('No SMS sent - risk level is low');
      }
    } catch (error: any) {
      console.error('Error in fetchHealthData:', error.message);
      Alert.alert(
        'Connection Error',
        `Failed to connect to the server: ${error.message}. Please ensure the server is running and try again.`
      );
    } finally {
      setLoading(false);
      console.log('Finished fetching health data');
    }
  };

  // Add useEffect to fetch data on component mount
  useEffect(() => {
    fetchHealthData();
  }, []);

  // Add useEffect to fetch data periodically
  useEffect(() => {
    const interval = setInterval(fetchHealthData, 60000); // Fetch every minute
    return () => clearInterval(interval);
  }, []);

  // Add debug useEffect to monitor state changes
  useEffect(() => {
    console.log('Latest Data:', latestData);
    console.log('Health Data:', healthData);
    console.log('Prediction:', prediction);
    console.log('Chart Data:', {
      timestamps,
      bpmData,
      stressData,
      alcoholData,
      tempData
    });
  }, [latestData, healthData, prediction, timestamps, bpmData, stressData, alcoholData, tempData]);

  useEffect(() => {
    if (user) {
      loadUserProfile();
    }
  }, [user]);

  const loadUserProfile = async () => {
    try {
      const response = await databases.listDocuments(
        DATABASE_ID,
        COLLECTION_ID,
        [
          Query.equal('userId', user?.id || '')
        ]
      );
      
      if (response.documents.length > 0) {
        const profile = response.documents[0];
        setPregnancyMonth(profile.pregnancyMonth || 0);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      Alert.alert('Error', 'Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  const getPregnancyProgressData = () => {
    const progress = (pregnancyMonth / 9) * 100;
    return [
      {
        name: 'Completed',
        population: progress,
        color: '#ff69b4',
        legendFontColor: '#7F7F7F',
        legendFontSize: 12,
      },
      {
        name: 'Remaining',
        population: 100 - progress,
        color: '#f0f0f0',
        legendFontColor: '#7F7F7F',
        legendFontSize: 12,
      },
    ];
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerContainer}>
          <Text style={styles.heading}>My Health Dashboard</Text>
          <TouchableOpacity 
            style={styles.profileButton}
            onPress={() => router.push('/(app)/profile')}
          >
            <Text style={styles.profileButtonText}>Profile</Text>
          </TouchableOpacity>
        </View>

        {user ? (
          <>
            <View style={styles.card}>
              <Text style={styles.welcome}>Welcome, {user.firstName || user.username}</Text>
              <Text style={styles.email}>{user.primaryEmailAddress?.emailAddress}</Text>
            </View>

            {loading ? (
              <Text style={styles.loadingText}>Loading...</Text>
            ) : pregnancyMonth > 0 ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Pregnancy Progress</Text>
                <Text style={styles.progressText}>
                  Month {pregnancyMonth} of 9
                </Text>
                <PieChart
                  data={getPregnancyProgressData()}
                  width={screenWidth - 64}
                  height={220}
                  chartConfig={{
                    backgroundColor: '#ffffff',
                    backgroundGradientFrom: '#ffffff',
                    backgroundGradientTo: '#ffffff',
                    color: (opacity = 1) => `rgba(255, 105, 180, ${opacity})`,
                  }}
                  accessor="population"
                  backgroundColor="transparent"
                  paddingLeft="15"
                  absolute
                />
                <Text style={styles.progressDescription}>
                  You are {Math.round((pregnancyMonth / 9) * 100)}% through your pregnancy journey!
                </Text>
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={styles.noDataText}>
                  Please update your pregnancy month in the profile section to see your progress.
                </Text>
                <TouchableOpacity
                  style={styles.updateButton}
                  onPress={() => router.push('/(app)/profile')}
                >
                  <Text style={styles.updateButtonText}>Update Profile</Text>
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.quote}>
              "Pregnancy is a journey. Trust your body, embrace the miracle." 🌸
            </Text>

            {loading ? (
              <Text style={styles.message}>Loading data...</Text>
            ) : healthData.length === 0 ? (
              <Text style={styles.message}>No data available yet.</Text>
            ) : (
              <>
                <Text style={styles.section}>Latest Health Metrics</Text>
                <View style={styles.metricsRow}>
                  <Metric title="BMI" value={latestData?.BMI?.toFixed(1) || 'N/A'} />
                  <Metric title="Activity" value={latestData?.Biking ? 'Biking' : latestData?.Walking ? 'Walking' : latestData?.Sitting ? 'Sitting' : 'None'} />
                  <Metric title="BPM" value={latestData?.bpm?.toFixed(0) || 'N/A'} />
                  <Metric title="Stress" value={latestData?.stress === 0 ? 'Low' : latestData?.stress === 1 ? 'Medium' : 'High'} />
                  <Metric title="Blood Pressure" value={latestData?.bp === 0 ? 'Normal' : latestData?.bp === 1 ? 'Elevated' : 'High'} />
                  <Metric title="Temperature" value={latestData?.temp?.toFixed(1) + '°C' || 'N/A'} />
                </View>

                <View style={styles.card}>
                  <Text style={styles.subHeading}>Risk Prediction</Text>
                  <Text style={[styles.predictionText, prediction === 1 ? styles.danger : styles.safe]}>
                    {prediction === 1 ? 'High Risk' : 'No Risk'}
                  </Text>
                </View>

                {bpmData.length > 0 && (
                  <>
                    <Text style={styles.section}>BPM Over Time</Text>
                    <LineChart
                      data={{
                        labels: timestamps,
                        datasets: [{ data: bpmData }]
                      }}
                      width={screenWidth - 48}
                      height={180}
                      yAxisLabel=""
                      // yAxisSuffix=" bpm"
                      chartConfig={{
                        ...chartConfig,
                        color: (opacity = 1) => `rgba(255, 105, 180, ${opacity})`,
                      }}
                      bezier
                      style={styles.chart}
                      withInnerLines={false}
                      withOuterLines={true}
                      withVerticalLines={false}
                      withHorizontalLines={true}
                      withDots={true}
                      withShadow={false}
                    />
                  </>
                )}

                {stressData.length > 0 && (
                  <>
                    <Text style={styles.section}>Stress Levels Over Time</Text>
                    <BarChart
                      data={{
                        labels: timestamps,
                        datasets: [{ data: stressData }]
                      }}
                      width={screenWidth - 48}
                      height={180}
                      yAxisLabel=""
                      yAxisSuffix=""
                      chartConfig={{
                        ...chartConfig,
                        color: (opacity = 1) => `rgba(147, 112, 219, ${opacity})`,
                      }}
                      style={styles.chart}
                    />
                  </>
                )}

                {alcoholData.length > 0 && (
                  <>
                    <Text style={styles.section}>Alcohol Consumption Over Time</Text>
                    <BarChart
                      data={{
                        labels: timestamps,
                        datasets: [{ data: alcoholData }]
                      }}
                      width={screenWidth - 48}
                      height={180}
                      yAxisLabel=""
                      yAxisSuffix=""
                      chartConfig={{
                        ...chartConfig,
                        color: (opacity = 1) => `rgba(255, 20, 147, ${opacity})`,
                      }}
                      style={styles.chart}
                    />
                  </>
                )}

                {tempData.length > 0 && (
                  <>
                    <Text style={styles.section}>Temperature Over Time</Text>
                    <LineChart
                      data={{
                        labels: timestamps,
                        datasets: [{ data: tempData }]
                      }}
                      width={screenWidth - 48}
                      height={180}
                      yAxisLabel=""
                      yAxisSuffix=" °C"
                      chartConfig={{
                        ...chartConfig,
                        color: (opacity = 1) => `rgba(255, 105, 180, ${opacity})`,
                      }}
                      bezier
                      style={styles.chart}
                      withInnerLines={false}
                      withOuterLines={true}
                      withVerticalLines={false}
                      withHorizontalLines={true}
                      withDots={true}
                      withShadow={false}
                    />
                  </>
                )}
              </>
            )}

            <TouchableOpacity
              onPress={handleLogout}
              style={[styles.logoutButton, signingOut && styles.logoutButtonDisabled]}
              disabled={signingOut}
            >
              <Text style={styles.logoutButtonText}>
                {signingOut ? 'Signing out...' : 'Sign Out'}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text style={styles.message}>Please sign in to view your dashboard.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    padding: 16,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  heading: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  welcome: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    color: '#666',
  },
  quote: {
    fontSize: 16,
    fontStyle: 'italic',
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  message: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginVertical: 20,
  },
  logoutButton: {
    backgroundColor: '#FF3B30',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  logoutButtonDisabled: {
    opacity: 0.7,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  subHeading: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  pregnancyWeekText: {
    fontSize: 16,
    color: '#666',
  },
  progressBarContainer: {
    height: 20,
    backgroundColor: '#e0e0e0',
    borderRadius: 10,
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FF3B30',
    borderRadius: 10,
  },
  progressText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  section: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
    marginLeft: 8,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metric: {
    width: '48%',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  metricTitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  predictionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  danger: {
    color: '#FF3B30',
  },
  safe: {
    color: '#4CAF50',
  },
  chart: {
    marginBottom: 20,
    borderRadius: 12,
    paddingRight: 24,
    paddingLeft: 8,
    paddingTop: 8,
    marginHorizontal: 8,
  },
  profileButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  profileButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  pieChartContainer: {
    alignItems: 'center',
    marginVertical: 16,
  },
  progressDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 20,
  },
  noDataText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
  },
  updateButton: {
    backgroundColor: '#ff69b4',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  updateButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
}); 