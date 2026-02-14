import { Account, Client, Databases, Query } from 'react-native-appwrite';
import 'react-native-url-polyfill/auto';

// Initialize Appwrite client
const client = new Client();

client
    .setEndpoint('https://fra.cloud.appwrite.io/v1')
    .setProject('68181a96000eef9d0071')
    .setLocale('en-US');

// Initialize Appwrite services
const account = new Account(client);
const databases = new Databases(client);

// Database and collection IDs
export const DATABASE_ID = '68181c220017ec994727';
export const COLLECTION_ID = '68181c3d001b592804a5';

// Test database connection
export async function testConnection() {
    try {
        // First check if we have an active session
        const session = await account.getSession('current');
        console.log('Active session found:', session);
    } catch (error) {
        console.log('No active session, creating anonymous session...');
        try {
            // Create anonymous session if no session exists
            const session = await account.createAnonymousSession();
            console.log('Anonymous session created:', session);
        } catch (sessionError) {
            console.error('Failed to create anonymous session:', sessionError);
            throw sessionError;
        }
    }

    try {
        // Test database access by attempting to list documents
        console.log('Testing database access...');
        const response = await databases.listDocuments(
            DATABASE_ID,
            COLLECTION_ID,
            [] // Empty array for queries to avoid version compatibility issues
        );
        console.log('Database connection successful:', response);
        return true;
    } catch (error: any) {
        console.error('Database connection failed:', error);
        
        // Check for specific error types
        if (error.message?.includes('not found')) {
            console.error('Database or collection not found. Please verify:');
            console.error('1. Database ID:', DATABASE_ID);
            console.error('2. Collection ID:', COLLECTION_ID);
            console.error('3. Database and collection exist in Appwrite console');
            console.error('4. Permissions are set correctly in Appwrite console');
        } else if (error.message?.includes('permission')) {
            console.error('Permission denied. Please check:');
            console.error('1. User has correct permissions in Appwrite console');
            console.error('2. Collection permissions are set correctly');
            console.error('3. Database permissions are set correctly');
        } else if (error.message?.includes('queries')) {
            console.error('Query format error. Please check:');
            console.error('1. Query parameters are properly formatted');
            console.error('2. Query values are within length limits');
            console.error('3. Query array is not empty and has less than 100 items');
        } else {
            console.error('Unexpected error:', error.message);
        }
        
        throw error;
    }
}

// Initialize database and collection
export async function initializeDatabase() {
    try {
        // Test the connection first
        await testConnection();
        console.log('Database initialized successfully');
        return true;
    } catch (error) {
        console.error('Database initialization failed:', error);
        throw error;
    }
}

// Helper function to create a query for filtering documents
export function createQuery(attribute: string, value: any) {
    try {
        return Query.equal(attribute, value);
    } catch (error) {
        console.error('Error creating query:', error);
        return null;
    }
}

export { account, client, databases };

