// Scale status constants — PHẢI khớp giá trị firmware/BE ghi (chữ thường: "stable"/"unstable")
export const ScaleStatus = {
    STABLE: 'stable',
    UNSTABLE: 'unstable'
};

// Ngưỡng cân hợp lệ (kg): dưới mức này coi là cân trống/nhiễu → bỏ khỏi đồ thị + summary
export const MIN_VALID_WEIGHT_KG = 2;

// Config update status
export const ConfigStatus = {
    IDLE: 'idle',
    SENDING: 'sending',
    SUCCESS: 'success',
    FAILED: 'failed'
};
