import { collection, addDoc, deleteDoc, doc, getDocs, query, orderBy, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { ReceiptFormValues } from './schemas';

export interface ReceiptData extends ReceiptFormValues {
  id?: string;
  createdAt?: any;
  updatedAt?: any;
}

export const saveReceiptToFirestore = async (receiptData: ReceiptFormValues): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'receipts'), {
      ...receiptData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    
    console.log('Receipt saved with ID: ', docRef.id);
    return docRef.id;
  } catch (error) {
    console.error('Error saving receipt: ', error);
    throw new Error('Failed to save receipt to database');
  }
};

export const deleteReceiptFromFirestore = async (receiptId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'receipts', receiptId));
    console.log('Receipt deleted with ID: ', receiptId);
  } catch (error) {
    console.error('Error deleting receipt: ', error);
    throw new Error('Failed to delete receipt from database');
  }
};

export const getAllReceipts = async (): Promise<ReceiptData[]> => {
  try {
    const receiptsRef = collection(db, 'receipts');
    const q = query(receiptsRef, orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    
    const receipts: ReceiptData[] = [];
    querySnapshot.forEach((doc) => {
      receipts.push({
        id: doc.id,
        ...doc.data()
      } as ReceiptData);
    });
    
    return receipts;
  } catch (error) {
    console.error('Error fetching receipts: ', error);
    throw new Error('Failed to fetch receipts from database');
  }
};

export const formatReceiptForFirestore = (receiptData: ReceiptFormValues): any => {
  return {
    ...receiptData,
    // Convert dates to strings for Firestore compatibility
    date: receiptData.date instanceof Date ? receiptData.date.toISOString() : receiptData.date,
    courseStartDate: receiptData.courseStartDate instanceof Date ? receiptData.courseStartDate.toISOString() : receiptData.courseStartDate,
  };
};
