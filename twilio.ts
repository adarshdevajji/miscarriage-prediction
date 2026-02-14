const API_URL = 'http://192.168.31.231:5001'; // Make sure to include the port number

const checkServerHealth = async () => {
  try {
    const response = await fetch(`${API_URL}/health`);
    if (!response.ok) {
      throw new Error(`Server health check failed: ${response.status}`);
    }
    const data = await response.json();
    return data.status === 'ok';
  } catch (error) {
    console.error('Server health check failed:', error);
    return false;
  }
};

export const sendRiskNotification = async (mobileNumber: string, userName: string, riskLevel: number) => {
  try {
    // First check if server is healthy
    const isHealthy = await checkServerHealth();
    if (!isHealthy) {
      throw new Error('Server is not responding');
    }

    console.log(`Sending ${riskLevel === 1 ? 'high' : 'low'} risk notification to:`, mobileNumber);
    const response = await fetch(`${API_URL}/send-sms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mobileNumber,
        userName,
        riskLevel,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Server error: ${errorData.error || response.status}`);
    }

    const result = await response.json();
    console.log('SMS sent successfully:', result);
    return true;
  } catch (error) {
    console.error('Error sending SMS:', error);
    throw error;
  }
}; 