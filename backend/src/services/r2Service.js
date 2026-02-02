const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const fs = require('fs');
const path = require('path');

class R2Service {
  constructor() {
    this.enabled = process.env.R2_ENABLED === 'true';
    
    if (this.enabled) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: process.env.R2_ENDPOINT,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
        }
      });
      
      this.bucketName = process.env.R2_BUCKET_NAME;
      this.publicUrl = process.env.R2_PUBLIC_URL;
      
      console.log('✅ R2 Service initialized');
      console.log('📦 Bucket:', this.bucketName);
      console.log('🌐 Public URL:', this.publicUrl);
    } else {
      console.log('⚠️  R2 disabled, using local storage');
    }
  }

  async uploadFile(filePath, customFileName = null) {
    if (!this.enabled) {
      return { success: true, url: filePath, key: null, local: true };
    }

    try {
      const fileName = customFileName || path.basename(filePath);
      const fileStream = fs.createReadStream(filePath);
      const fileStats = fs.statSync(filePath);
      const fileExtension = path.extname(fileName).toLowerCase();
      
      let contentType = 'application/octet-stream';
      if (['.mp4', '.mkv', '.avi', '.mov', '.flv', '.webm', '.wmv'].includes(fileExtension)) {
        contentType = 'video/mp4';
      }

      const key = `videos/${fileName}`;

      console.log(`📤 Uploading to R2: ${fileName} (${(fileStats.size / 1024 / 1024).toFixed(2)} MB)`);

      const upload = new Upload({
        client: this.client,
        params: {
          Bucket: this.bucketName,
          Key: key,
          Body: fileStream,
          ContentType: contentType
        }
      });

      upload.on('httpUploadProgress', (progress) => {
        const percent = Math.round((progress.loaded / progress.total) * 100);
        if (percent % 10 === 0) {
          console.log(`📊 R2 Upload: ${percent}%`);
        }
      });

      await upload.done();

      const publicUrl = `${this.publicUrl}/${key}`;
      
      console.log(`✅ Uploaded to R2: ${publicUrl}`);

      // Delete local file after upload
      try {
        fs.unlinkSync(filePath);
        console.log(`🗑️  Deleted local file: ${filePath}`);
      } catch (err) {
        console.warn(`⚠️  Could not delete local file: ${err.message}`);
      }

      return {
        success: true,
        url: publicUrl,
        key: key,
        size: fileStats.size
      };

    } catch (error) {
      console.error('❌ R2 Upload Error:', error.message);
      throw error;
    }
  }

  async deleteFile(key) {
    if (!this.enabled || !key) {
      return { success: true };
    }

    try {
      await this.client.send(new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key
      }));
      
      console.log(`🗑️  Deleted from R2: ${key}`);
      return { success: true };
      
    } catch (error) {
      console.error('❌ R2 Delete Error:', error.message);
      return { success: false, error: error.message };
    }
  }

  getPublicUrl(key) {
    if (!this.enabled) return null;
    return `${this.publicUrl}/${key}`;
  }

  isEnabled() {
    return this.enabled;
  }
}

module.exports = new R2Service();
