export function camelToSnakeCase(str: string):string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

function snakeToCamel(snakeStr: string): string {
    return snakeStr.replace(/(_\w)/g, function(match) {
        return match[1].toUpperCase();
    });
}

export default snakeToCamel;