type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export const logger = {
    debug: (msg: string, obj?: object) => log('debug', msg, obj),
    info: (msg: string, obj?: object) => log('info', msg, obj),
    warn: (msg: string, obj?: object) => log('warn', msg, obj),
    error: (msg: string, obj?: object) => log('error', msg, obj),
};

function log(level: LogLevel, msg: string, obj?: object) {
    const entry = {
        level,
        time: new Date().toISOString(),
        msg,
        ...(obj && { data: obj }),
    };

    if (level === 'error') {
        console.error(JSON.stringify(entry));
    } else if (level === 'warn') {
        console.warn(JSON.stringify(entry));
    } else {
        console.log(JSON.stringify(entry));
    }
}