import axios from 'axios';

const API_BASE_URL = 'http://localhost:3001';

// Configure axios to send cookies with requests
axios.defaults.withCredentials = true;

// User API calls
export const fetchUsers = async () => {
    const response = await axios.get(`${API_BASE_URL}/user/list`);
    return response.data;
};

export const fetchUser = async (userId) => {
    const response = await axios.get(`${API_BASE_URL}/user/${userId}`);
    return response.data;
};

export const fetchUserCommentCounts = async (userId) => {
    const response = await axios.get(`${API_BASE_URL}/user/${userId}/commentCounts`);
    return response.data;
};

export const fetchUserHighlights = async (userId) => {
    const response = await axios.get(`${API_BASE_URL}/user/${userId}/highlights`);
    return response.data;
};

export const fetchUserMentions = async (userId) => {
    const response = await axios.get(`${API_BASE_URL}/user/${userId}/mentions`);
    return response.data;
};

// Photo API calls
export const fetchUserPhotos = async (userId) => {
    const response = await axios.get(`${API_BASE_URL}/photosOfUser/${userId}`);
    return response.data;
};

// Comment API calls
export const fetchUserComments = async (userId) => {
    const response = await axios.get(`${API_BASE_URL}/commentsOfUser/${userId}`);
    return response.data;
};

// Auth API calls
export const login = async (login_name) => {
    const response = await axios.post(`${API_BASE_URL}/admin/login`, { login_name });
    return response.data;
};

export const logout = async () => {
    const response = await axios.post(`${API_BASE_URL}/admin/logout`);
    return response.data;
};

export const addComment = async (photoId, comment, mentions = []) => {
    const response = await axios.post(
        `${API_BASE_URL}/commentsOfPhoto/${photoId}`,
        { comment, mentions },
        { withCredentials: true }
    );
    return response.data;
};

// Check current session
export const checkSession = async () => {
    const response = await axios.get(`${API_BASE_URL}/admin/session`);
    return response.data;
};

// Like / Unlike Photo

export const toggleLike = async (photoId) => {
    const response = await axios.post(
        `http://localhost:3001/photos/like/${photoId}`,
        {},
        { withCredentials: true }
    );

    return response.data; // { likes: [...], likedByUser: true/false }
};

export const deletePhoto = async (photoId) => {
    return axios.delete(`${API_BASE_URL}/photos/${photoId}`, { withCredentials: true });
};

export const deleteComment = async (commentId) => {
    return axios.delete(`${API_BASE_URL}/comments/${commentId}`, { withCredentials: true });
};


export const deleteUser = async (userId) => {
    return axios.delete(`${API_BASE_URL}/user/${userId}`, { withCredentials: true });
};
