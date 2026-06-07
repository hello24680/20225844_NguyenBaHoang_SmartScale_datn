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

// Ngưỡng cân hợp lệ (kg): lượt cân dưới mức này coi là cân trống/nhiễu (không phải số đo người thật)
// → bỏ khỏi đồ thị "Weight over time" và Weight summary (Average/Change/Weigh-ins) cho khớp.
export const MIN_VALID_WEIGHT_KG = 2;

// Config update status
export const ConfigStatus = {
    IDLE: 'idle',
    SENDING: 'sending',
    SUCCESS: 'success',
    FAILED: 'failed'
};
