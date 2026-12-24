let ioInstance = null;

export const setSocketIO = (io) => {
  ioInstance = io;
};

export const getSocketIO = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
};

export const emitToFranchise = (franchiseeId, event, payload) => {
  if (!ioInstance || !franchiseeId) return;
  ioInstance.to(`franchise:${String(franchiseeId)}`).emit(event, payload);
};

export const emitToRole = (role, event, payload) => {
  if (!ioInstance || !role) return;
  ioInstance.to(`role:${role}`).emit(event, payload);
};
