import { useAuth, useUser } from '@clerk/clerk-expo';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Databases, Query } from 'react-native-appwrite';
import { client, COLLECTION_ID, DATABASE_ID } from '../lib/appwrite';

const databases = new Databases(client);

// Helper function to generate unique ID
const generateUniqueId = () => {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
};

export default function Profile() {
  const { signOut } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  
  // User-entered fields
  const [age, setAge] = useState('');
  const [mobileNumber, setMobileNumber] = useState('+910000000000');
  const [bmi, setBmi] = useState('0.0');

  // Backend-generated fields (initialized with default values)
  const [nmisc, setNmisc] = useState('0');
  const [biking, setBiking] = useState('0');
  const [walking, setWalking] = useState('0');
  const [sitting, setSitting] = useState('0');
  const [location, setLocation] = useState('0');
  const [temp, setTemp] = useState('0.0');
  const [bpm, setBpm] = useState('0.0');
  const [stress, setStress] = useState('0');
  const [bp, setBp] = useState('0');
  const [alcoholConsumption, setAlcoholConsumption] = useState('0.0');
  const [pregnancyMonth, setPregnancyMonth] = useState('');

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
        // Load user-entered values
        setAge(profile.Age?.toString() || '');
        setMobileNumber(profile.mobileNumber || '+910000000000');
        setBmi(profile.BMI?.toString() || '0.0');

        // Load backend-generated values
        setNmisc(profile.Nmisc?.toString() || '0');
        setBiking(profile.Biking?.toString() || '0');
        setWalking(profile.Walking?.toString() || '0');
        setSitting(profile.Sitting?.toString() || '0');
        setLocation(profile.Location?.toString() || '0');
        setTemp(profile.temp?.toString() || '0.0');
        setBpm(profile.bpm?.toString() || '0.0');
        setStress(profile.stress?.toString() || '0');
        setBp(profile.bp?.toString() || '0');
        setAlcoholConsumption(profile.AlcoholConsumption?.toString() || '0.0');
        setPregnancyMonth(profile.pregnancyMonth?.toString() || '');
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      Alert.alert('Error', 'Failed to load profile. Please try again.');
    }
  };

  const saveProfile = async () => {
    if (!user) return;

    try {
      setLoading(true);
      
      // Validate age
      const ageNum = parseInt(age);
      if (isNaN(ageNum) || ageNum < 13 || ageNum > 100) {
        Alert.alert('Invalid Input', 'Age must be between 13 and 100');
        return;
      }

      // Validate BMI
      const bmiNum = parseFloat(bmi);
      if (isNaN(bmiNum) || bmiNum < 10 || bmiNum > 50) {
        Alert.alert('Invalid Input', 'BMI must be between 10 and 50');
        return;
      }

      // Validate pregnancy month
      const month = parseInt(pregnancyMonth);
      if (isNaN(month) || month < 1 || month > 9) {
        Alert.alert('Invalid Input', 'Pregnancy month must be between 1 and 9');
        return;
      }

      // Validate mobile number format
      if (!mobileNumber.match(/^\+91\d{10}$/)) {
        Alert.alert('Invalid Input', 'Mobile number must be in format +91XXXXXXXXXX');
        return;
      }

      const profileData = {
        userId: user.id,
        // User-entered values
        Age: ageNum,
        mobileNumber,
        BMI: bmiNum,
        pregnancyMonth: month,
        // Backend-generated values (preserved from existing data or defaults)
        Nmisc: parseInt(nmisc) || 0,
        Biking: parseInt(biking) || 0,
        Walking: parseInt(walking) || 0,
        Sitting: parseInt(sitting) || 0,
        Location: parseInt(location) || 0,
        temp: parseFloat(temp) || 0.0,
        bpm: parseFloat(bpm) || 0.0,
        stress: parseInt(stress) || 0,
        bp: parseInt(bp) || 0,
        AlcoholConsumption: parseFloat(alcoholConsumption) || 0.0,
        timestamp: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      // Check if profile exists
      const existingProfiles = await databases.listDocuments(
        DATABASE_ID,
        COLLECTION_ID,
        [
          Query.equal('userId', user.id)
        ]
      );

      if (existingProfiles.documents.length > 0) {
        // Update existing profile
        await databases.updateDocument(
          DATABASE_ID,
          COLLECTION_ID,
          existingProfiles.documents[0].$id,
          profileData
        );
      } else {
        // Create new profile
        await databases.createDocument(
          DATABASE_ID,
          COLLECTION_ID,
          generateUniqueId(),
          profileData
        );
      }

      Alert.alert('Success', 'Profile updated successfully');
    } catch (error: any) {
      console.error('Error saving profile:', error);
      Alert.alert('Error', error.message || 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      router.replace('/sign-in');
    } catch (error: any) {
      console.error('Logout error:', error);
      Alert.alert('Logout Failed', error.message || 'Something went wrong');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerContainer}>
          <Text style={styles.heading}>My Profile</Text>
          <TouchableOpacity 
            style={styles.dashboardButton}
            onPress={() => router.push('/(app)/dashboard')}
          >
            <Text style={styles.dashboardButtonText}>Dashboard</Text>
          </TouchableOpacity>
        </View>

        {user ? (
          <>
            <View style={styles.card}>
              <Text style={styles.welcome}>Welcome, {user.firstName || user.username}</Text>
              <Text style={styles.email}>{user.primaryEmailAddress?.emailAddress}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Personal Information</Text>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Age</Text>
                <TextInput
                  style={styles.input}
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                  placeholder="Enter your age"
                  maxLength={3}
                />
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Mobile Number</Text>
                <TextInput
                  style={styles.input}
                  value={mobileNumber}
                  onChangeText={setMobileNumber}
                  keyboardType="phone-pad"
                  placeholder="Enter mobile number (+91XXXXXXXXXX)"
                />
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>BMI</Text>
                <TextInput
                  style={styles.input}
                  value={bmi}
                  onChangeText={setBmi}
                  keyboardType="decimal-pad"
                  placeholder="Enter BMI"
                />
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Pregnancy Month (1-9)</Text>
                <TextInput
                  style={styles.input}
                  value={pregnancyMonth}
                  onChangeText={setPregnancyMonth}
                  keyboardType="number-pad"
                  placeholder="Enter pregnancy month"
                  maxLength={1}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.saveButton, loading && styles.saveButtonDisabled]}
              onPress={saveProfile}
              disabled={loading}
            >
              <Text style={styles.saveButtonText}>
                {loading ? 'Saving...' : 'Save Profile'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Text style={styles.logoutButtonText}>Logout</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text style={styles.errorText}>Please sign in to view your profile</Text>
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
  dashboardButton: {
    backgroundColor: '#ff69b4',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  dashboardButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  card: {
    backgroundColor: 'white',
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
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: '#666',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  saveButton: {
    backgroundColor: '#ff69b4',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  logoutButton: {
    backgroundColor: '#ff4444',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    color: '#ff4444',
    textAlign: 'center',
    fontSize: 16,
  },
}); 