import { InternalServerError } from '../../utils/errors';

/**
 * Get file extension from content type
 */
function getExtensionFromContentType(contentType: string): string {
    const extensions: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/gif': 'gif',
        'image/webp': 'webp',
        'image/svg+xml': 'svg',
    };

    return extensions[contentType] || 'bin';
}

/**
 * Upload avatar to R2 storage
 */
export async function uploadAvatar(
    bucket: R2Bucket,
    userId: number,
    file: ArrayBuffer,
    contentType: string
): Promise<string> {
    try {
        const extension = getExtensionFromContentType(contentType);
        const key = `avatars/user-${userId}.${extension}`;

        await bucket.put(key, file, {
            httpMetadata: {
                contentType,
            },
        });

        return key;
    } catch (error) {
        console.error('Error uploading avatar:', error);
        throw new InternalServerError('Failed to upload avatar');
    }
}

/**
 * Get avatar from R2 storage
 */
export async function getAvatar(bucket: R2Bucket, userId: number): Promise<R2ObjectBody | null> {
    try {
        // List objects with the user's avatar prefix
        const list = await bucket.list({ prefix: `avatars/user-${userId}` });

        if (list.objects.length === 0) {
            return null;
        }

        // Get the first matching avatar
        const avatarKey = list.objects[0].key;
        return await bucket.get(avatarKey);
    } catch (error) {
        console.error('Error getting avatar:', error);
        throw new InternalServerError('Failed to get avatar');
    }
}

/**
 * Delete avatar from R2 storage
 */
export async function deleteAvatar(bucket: R2Bucket, userId: number): Promise<boolean> {
    try {
        // List objects with the user's avatar prefix
        const list = await bucket.list({ prefix: `avatars/user-${userId}` });

        if (list.objects.length === 0) {
            return false;
        }

        // Delete all matching avatars (should be only one)
        for (const obj of list.objects) {
            await bucket.delete(obj.key);
        }

        return true;
    } catch (error) {
        console.error('Error deleting avatar:', error);
        throw new InternalServerError('Failed to delete avatar');
    }
}

/**
 * Generate avatar URL for API responses
 */
export function generateAvatarUrl(userId: number, baseUrl: string): string {
    return `${baseUrl}/api/v1/users/${userId}/avatar`;
}
