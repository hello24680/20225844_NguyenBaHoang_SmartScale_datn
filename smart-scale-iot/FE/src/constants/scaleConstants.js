// Scale status constants — PHẢI khớp giá trị firmware/BE ghi (chữ thường: "stable"/"unstable")
export const ScaleStatus = {
    STABLE: 'stable',
    UNSTABLE: 'unstable'
};

// MQTT Command types
export const MqttCommand = {
    UPDATE_CONFIG: 'update_config',
    UPDATE_WIFI: 'update_wifi'
};

// Config update status
export const ConfigStatus = {
    IDLE: 'idle',
    SENDING: 'sending',
    SUCCESS: 'success',
    FAILED: 'failed'
};
