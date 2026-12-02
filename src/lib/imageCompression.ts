import imageCompression from 'browser-image-compression';

/**
 * 压缩用户上传的照片：
 * 宽度 <= 800px，体积 <= 200KB，统一输出 JPEG，适配活动现场手机弱网环境
 */
export async function compressAvatarImage(file: File): Promise<File> {
  const options = {
    maxSizeMB: 0.195, // <= 200KB
    maxWidthOrHeight: 800,
    useWebWorker: true,
    fileType: 'image/jpeg',
    initialQuality: 0.82,
  };

  const compressedBlob = await imageCompression(file, options);
  return new File(
    [compressedBlob],
    file.name.replace(/\.[^.]+$/, '') + '.jpg',
    { type: 'image/jpeg' }
  );
}
