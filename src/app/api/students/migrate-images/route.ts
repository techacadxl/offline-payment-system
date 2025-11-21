import { NextRequest, NextResponse } from 'next/server';
import { db, storage } from '@/lib/firebase';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { studentId } = body;

    // Get student document
    const studentsSnapshot = await getDocs(collection(db, 'students'));
    const studentDoc = studentsSnapshot.docs.find(d => d.id === studentId);
    
    if (!studentDoc) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      );
    }

    const studentData = studentDoc.data();
    const updates: any = {};

    // Helper function to extract Google Drive link from base64 HTML
    const extractDriveLinkFromBase64 = (base64Html: string): string | null => {
      try {
        const base64Part = base64Html.split(',')[1] || base64Html;
        const htmlContent = Buffer.from(base64Part, 'base64').toString('utf-8');
        
        // Try multiple patterns to find Google Drive file ID
        const patterns = [
          /\/file\/d\/([a-zA-Z0-9_-]+)/,
          /id=([a-zA-Z0-9_-]+)/,
          /"fileId":"([a-zA-Z0-9_-]+)"/,
          /file\/d\/([a-zA-Z0-9_-]+)/,
          /drive\.google\.com\/.*[?&]id=([a-zA-Z0-9_-]+)/,
        ];
        
        for (const pattern of patterns) {
          const match = htmlContent.match(pattern);
          if (match && match[1]) {
            return `https://drive.google.com/uc?export=download&id=${match[1]}`;
          }
        }
        
        return null;
      } catch (error) {
        return null;
      }
    };

    // Helper function to download and upload image
    const migrateImage = async (imageData: string, fieldName: string) => {
      if (!imageData) {
        return null;
      }

      // Handle base64 HTML - extract Google Drive link first
      let googleDriveLink = imageData;
      if (imageData.startsWith('data:text/html')) {
        const extractedLink = extractDriveLinkFromBase64(imageData);
        if (!extractedLink) {
          return null;
        }
        googleDriveLink = extractedLink;
      }

      if (!googleDriveLink.includes('drive.google.com')) {
        return null;
      }

      try {
        // Convert Google Drive link to direct download link
        // Format: https://drive.google.com/u/0/open?usp=forms_web&id=FILE_ID
        // Or: https://drive.google.com/file/d/FILE_ID/view
        let fileId = '';
        
        // Try different Google Drive URL formats
        const idMatch1 = googleDriveLink.match(/[?&]id=([^&]+)/);
        const idMatch2 = googleDriveLink.match(/\/file\/d\/([^\/]+)/);
        
        if (idMatch1) {
          fileId = idMatch1[1];
        } else if (idMatch2) {
          fileId = idMatch2[1];
        } else {
          return null;
        }

        // Use direct download URL format
        const directDownloadUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
        
        // Download image with retry logic
        let response;
        let retries = 3;
        
        while (retries > 0) {
          try {
            response = await fetch(directDownloadUrl, {
              redirect: 'follow',
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
              }
            });

            // Check if response is HTML (Google Drive warning page)
            const contentType = response.headers.get('content-type') || '';
            if (contentType.includes('text/html')) {
              // Try alternative download method
              const altUrl = `https://drive.google.com/uc?id=${fileId}`;
              response = await fetch(altUrl, {
                redirect: 'follow',
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
              });
            }

            if (response.ok) {
              break;
            }
          } catch (error) {
            retries--;
            if (retries === 0) throw error;
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }

        if (!response || !response.ok) {
          throw new Error(`Failed to download: ${response?.statusText || 'Unknown error'}`);
        }

        const blob = await response.blob();
        const arrayBuffer = await blob.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // Determine file extension
        const contentType = response.headers.get('content-type') || 'image/jpeg';
        const extension = contentType.split('/')[1] || 'jpg';

        // Upload to Firebase Storage
        const fileName = `${fieldName}_${Date.now()}.${extension}`;
        const storagePath = `students/${studentId}/${fileName}`;
        const storageRef = ref(storage, storagePath);

        await uploadBytes(storageRef, buffer);

        // Get download URL
        const downloadUrl = await getDownloadURL(storageRef);

        return downloadUrl;
      } catch (error: any) {
        return null;
      }
    };

    // Migrate each image field
    if (studentData.idProofFront) {
      const firebaseUrl = await migrateImage(studentData.idProofFront, 'idProofFront');
      if (firebaseUrl) {
        updates.idProofFront = firebaseUrl;
        updates.idProofFrontMigrated = true;
      }
    }

    if (studentData.idProofBack) {
      const firebaseUrl = await migrateImage(studentData.idProofBack, 'idProofBack');
      if (firebaseUrl) {
        updates.idProofBack = firebaseUrl;
        updates.idProofBackMigrated = true;
      }
    }

    if (studentData.passportPhoto || studentData.passportPic) {
      const photoLink = studentData.passportPhoto || studentData.passportPic;
      const firebaseUrl = await migrateImage(photoLink, 'passportPhoto');
      if (firebaseUrl) {
        updates.passportPhoto = firebaseUrl;
        updates.passportPhotoMigrated = true;
      }
    }

    // Update student document with Firebase Storage URLs
    if (Object.keys(updates).length > 0) {
      await updateDoc(doc(db, 'students', studentId), updates);
    }

    return NextResponse.json({
      success: true,
      message: 'Images migrated successfully',
      updates
    });

  } catch (error: any) {
    return NextResponse.json(
      { 
        error: 'Failed to migrate images',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

