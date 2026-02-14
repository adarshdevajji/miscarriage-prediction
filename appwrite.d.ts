declare module 'react-native-appwrite' {
    export class Client {
        constructor();
        setEndpoint(endpoint: string): this;
        setProject(project: string): this;
        setLocale(locale: string): this;
        config: {
            endpoint: string;
            project: string;
            locale: string;
        };
    }

    export class Account {
        constructor(client: Client);
        getSession(sessionId: string): Promise<Session>;
        createAnonymousSession(): Promise<Session>;
        deleteSession(sessionId: string): Promise<void>;
    }

    export class Databases {
        constructor(client: Client);
        listDocuments(databaseId: string, collectionId: string, queries?: string[]): Promise<{ documents: Document[] }>;
        createDocument(databaseId: string, collectionId: string, documentId: string, data: any): Promise<Document>;
        updateDocument(databaseId: string, collectionId: string, documentId: string, data: any): Promise<Document>;
        deleteDocument(databaseId: string, collectionId: string, documentId: string): Promise<void>;
    }

    export interface Document {
        $id: string;
        $collectionId: string;
        $databaseId: string;
        $createdAt: string;
        $updatedAt: string;
        [key: string]: any;
    }

    export interface Session {
        $id: string;
        userId: string;
        expire: string;
        provider: string;
        providerUid: string;
        providerAccessToken: string;
        providerAccessTokenExpiry: string;
        providerRefreshToken: string;
        ip: string;
        osCode: string;
        osName: string;
        osVersion: string;
        clientType: string;
        clientCode: string;
        clientName: string;
        clientVersion: string;
        clientEngine: string;
        clientEngineVersion: string;
        deviceName: string;
        deviceBrand: string;
        deviceModel: string;
        countryCode: string;
        countryName: string;
        current: boolean;
    }

    export class Query {
        static equal(attribute: string, value: any): string;
        static notEqual(attribute: string, value: any): string;
        static lessThan(attribute: string, value: any): string;
        static lessThanEqual(attribute: string, value: any): string;
        static greaterThan(attribute: string, value: any): string;
        static greaterThanEqual(attribute: string, value: any): string;
        static search(attribute: string, value: string): string;
        static orderAsc(attribute: string): string;
        static orderDesc(attribute: string): string;
        static limit(limit: number): string;
        static offset(offset: number): string;
    }
} 