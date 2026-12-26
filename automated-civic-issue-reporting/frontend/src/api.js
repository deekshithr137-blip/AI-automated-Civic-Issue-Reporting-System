import axios from 'axios';
const serverOrigin=`${window.location.protocol}//${window.location.hostname}:5000`;
const api=axios.create({baseURL:import.meta.env.VITE_API_URL||`${serverOrigin}/api`});
api.interceptors.request.use(c=>{const t=localStorage.getItem('token');if(t)c.headers.Authorization='Bearer '+t;return c});
export const uploadBase=import.meta.env.VITE_UPLOAD_URL||serverOrigin;export default api;
