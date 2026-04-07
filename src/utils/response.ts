import { ApiResponse } from './customTypes';

/**
 * Create a successful API response
 */
export function successResponse<T>(params: {
    data?: T;
    message: string;
    status?: number;
    pagination?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
    toastMessage?: string;
}): ApiResponse<T> {
    return {
        isSuccess: true,
        status: params.status || 200,
        message: params.message,
        data: params.data,
        pagination: params.pagination,
        toastMessage: params.toastMessage || params.message,
    };
}

/**
 * Create an error API response
 */
export function errorResponse(params: {
    message: string;
    status?: number;
    error?: string;
}): ApiResponse {
    return {
        isSuccess: false,
        status: params.status || 500,
        message: params.message,
        toastMessage: params.message,
    };
}
