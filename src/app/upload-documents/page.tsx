'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Upload, CheckCircle2, XCircle, Image as ImageIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

function UploadDocumentsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const admissionId = searchParams.get('admissionId');
  const enrollmentId = searchParams.get('enrollmentId');
  const courseId = searchParams.get('courseId');
  const studentEmail = searchParams.get('email');

  const [documents, setDocuments] = useState<{
    aadharFront: File | null;
    aadharBack: File | null;
    passportPhoto: File | null;
  }>({
    aadharFront: null,
    aadharBack: null,
    passportPhoto: null,
  });

  const [previews, setPreviews] = useState<{
    aadharFront: string | null;
    aadharBack: string | null;
    passportPhoto: string | null;
  }>({
    aadharFront: null,
    aadharBack: null,
    passportPhoto: null,
  });

  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!admissionId && !enrollmentId) {
      setError('Missing admission or enrollment ID. Please return to the payment page.');
    }
  }, [admissionId, enrollmentId]);

  const handleFileChange = (type: 'aadharFront' | 'aadharBack' | 'passportPhoto', file: File | null) => {
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      alert('Please upload only image files (JPEG, PNG, or WebP)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size should be less than 5MB');
      return;
    }

    setDocuments((prev) => ({ ...prev, [type]: file }));

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviews((prev) => ({ ...prev, [type]: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!documents.aadharFront || !documents.aadharBack || !documents.passportPhoto) {
      setError('कृपया सभी दस्तावेज़ अपलोड करें (Please upload all documents)');
      return;
    }

    if (!admissionId && !enrollmentId) {
      setError('Missing admission or enrollment ID');
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const sanitizedEmail = (studentEmail || 'unknown').replace(/[^a-zA-Z0-9]/g, '_');
      const timestamp = Date.now();
      const uploadPath = `documents/${sanitizedEmail}/${timestamp}`;

      // Upload Aadhar Front
      const aadharFrontRef = ref(storage, `${uploadPath}/aadhar_front.${documents.aadharFront.name.split('.').pop()}`);
      await uploadBytes(aadharFrontRef, documents.aadharFront);
      const aadharFrontUrl = await getDownloadURL(aadharFrontRef);

      // Upload Aadhar Back
      const aadharBackRef = ref(storage, `${uploadPath}/aadhar_back.${documents.aadharBack.name.split('.').pop()}`);
      await uploadBytes(aadharBackRef, documents.aadharBack);
      const aadharBackUrl = await getDownloadURL(aadharBackRef);

      // Upload Passport Photo
      const passportPhotoRef = ref(storage, `${uploadPath}/passport_photo.${documents.passportPhoto.name.split('.').pop()}`);
      await uploadBytes(passportPhotoRef, documents.passportPhoto);
      const passportPhotoUrl = await getDownloadURL(passportPhotoRef);

      // Save to admissions collection
      const response = await fetch('/api/admissions/update-documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          admissionId: admissionId,
          enrollmentId: enrollmentId,
          courseId: courseId,
          documents: {
            idProofFront: aadharFrontUrl,
            idProofBack: aadharBackUrl,
            passportPic: passportPhotoUrl,
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save documents');
      }

      setSuccess(true);
      
      // Redirect to home after 3 seconds
      setTimeout(() => {
        router.push('/');
      }, 3000);
    } catch (error: any) {
      console.error('Upload error:', error);
      setError(error.message || 'Failed to upload documents. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-white to-blue-50 p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
              <h2 className="text-2xl font-bold text-green-700">Documents Uploaded Successfully!</h2>
              <p className="text-gray-600">
                आपके दस्तावेज़ सफलतापूर्वक अपलोड हो गए हैं। धन्यवाद!
              </p>
              <p className="text-sm text-gray-500">
                Redirecting to home page...
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50 py-10 px-4">
      <div className="max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-center">Upload Documents</CardTitle>
            <CardDescription className="text-center">
              कृपया अपने दस्तावेज़ अपलोड करें (Please upload your documents)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Aadhar Front */}
            <div className="space-y-2">
              <Label htmlFor="aadharFront" className="text-base font-semibold">
                Aadhar Card Front (आधार कार्ड सामने) *
              </Label>
              <div className="flex gap-4">
                <div className="flex-1">
                  <Input
                    id="aadharFront"
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange('aadharFront', e.target.files?.[0] || null)}
                    className="cursor-pointer"
                    disabled={uploading}
                  />
                </div>
                {previews.aadharFront && (
                  <div className="w-24 h-24 border rounded-lg overflow-hidden">
                    <img
                      src={previews.aadharFront}
                      alt="Aadhar Front Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Aadhar Back */}
            <div className="space-y-2">
              <Label htmlFor="aadharBack" className="text-base font-semibold">
                Aadhar Card Back (आधार कार्ड पीछे) *
              </Label>
              <div className="flex gap-4">
                <div className="flex-1">
                  <Input
                    id="aadharBack"
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange('aadharBack', e.target.files?.[0] || null)}
                    className="cursor-pointer"
                    disabled={uploading}
                  />
                </div>
                {previews.aadharBack && (
                  <div className="w-24 h-24 border rounded-lg overflow-hidden">
                    <img
                      src={previews.aadharBack}
                      alt="Aadhar Back Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Passport Photo */}
            <div className="space-y-2">
              <Label htmlFor="passportPhoto" className="text-base font-semibold">
                Passport Size Photo (पासपोर्ट साइज़ फोटो) *
              </Label>
              <div className="flex gap-4">
                <div className="flex-1">
                  <Input
                    id="passportPhoto"
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange('passportPhoto', e.target.files?.[0] || null)}
                    className="cursor-pointer"
                    disabled={uploading}
                  />
                </div>
                {previews.passportPhoto && (
                  <div className="w-24 h-24 border rounded-lg overflow-hidden">
                    <img
                      src={previews.passportPhoto}
                      alt="Passport Photo Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <Button
                onClick={handleSubmit}
                disabled={uploading || !documents.aadharFront || !documents.aadharBack || !documents.passportPhoto}
                className="flex-1"
                size="lg"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    Submit Documents
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push('/')}
                disabled={uploading}
                size="lg"
              >
                Cancel
              </Button>
            </div>

            <p className="text-sm text-gray-500 text-center">
              * Maximum file size: 5MB | Supported formats: JPEG, PNG, WebP
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function UploadDocumentsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50 py-10 px-4">
        <div className="max-w-3xl mx-auto">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" />
                <p className="mt-4 text-gray-600">Loading...</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    }>
      <UploadDocumentsContent />
    </Suspense>
  );
}

