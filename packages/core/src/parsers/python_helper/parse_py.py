import sys
import json
import astroid
from astroid import MANAGER
from astroid.nodes import Import, ImportFrom, FunctionDef, AsyncFunctionDef, Call, Name, Attribute, ClassDef

IO_LIBS = {
    'http': ['requests', 'httpx'],
    'db': ['sqlalchemy', 'psycopg', 'psycopg2', 'pymysql', 'sqlite3'],
    'cache': ['redis'],
    'fs': ['os', 'pathlib'],
    'queue': ['pika', 'kombu'],
    'cloud': ['boto3', 'google.cloud']
}
ALL_IO_LIBS = [lib for sublist in IO_LIBS.values() for lib in sublist]
ROUTE_METHODS = ['get', 'post', 'put', 'delete', 'patch', 'route']

def get_call_path(node):
    """Recursively reconstruct the full call path, e.g., 'requests.get'"""
    if isinstance(node, Name):
        return node.name
    if isinstance(node, Attribute):
        return f"{get_call_path(node.expr)}.{node.attrname}"
    return None

def parse_python_file(file_path):
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
        
        ast = None
        try:
            ast = MANAGER.ast_from_string(content, filepath=file_path)
        except (SyntaxError, UnicodeDecodeError) as e:
            # If ast_from_string fails, try ast_from_file as a fallback
            try:
                ast = MANAGER.ast_from_file(file_path)
            except Exception as file_parse_error:
                # If ast_from_file also fails, return error structure
                return {
                    "path": file_path,
                    "language": "python",
                    "imports": [],
                    "functions": [],
                    "routes": [],
                    "ioSites": [],
                    "error": f"Failed to parse with ast_from_file: {str(file_parse_error)}"
                }
        
        if ast is None:
             return {
                "path": file_path,
                "language": "python",
                "imports": [],
                "functions": [],
                "routes": [],
                "ioSites": [],
                "error": "Unknown parsing error: AST object is None"
            }
        
        # Removed debug print: print(f"DEBUG: AST type: {type(ast)}, number of children: {len(list(ast.get_children()))}", file=sys.stderr)

    except Exception as e:
        # Catch any other exceptions during file reading or initial ast_from_string attempt
        return {
            "path": file_path,
            "language": "python",
            "imports": [],
            "functions": [],
            "routes": [],
            "ioSites": [],
            "error": f"Failed to read or initial parse: {str(e)}"
        }

    imports = []
    functions = []
    routes = []
    io_sites = []
    imported_io_libs = set()

    def process_node(node):
        # Process imports
        if isinstance(node, (Import, ImportFrom)):
            for name, _ in node.names:
                imports.append(name)
                # Removed debug print: print(f"DEBUG: Found import: {name}, from node.names: {node.names}", file=sys.stderr)
                if name in ALL_IO_LIBS:
                    imported_io_libs.add(name)
        
        # Process function and method definitions
        elif isinstance(node, (FunctionDef, AsyncFunctionDef)):
            is_method = isinstance(node.parent, ClassDef)
            func_name = f"{node.parent.name}.{node.name}" if is_method else node.name
            
            functions.append({
                "name": func_name,
                "startLine": node.fromlineno,
                "endLine": node.tolineno,
                "loc": node.tolineno - node.fromlineno + 1,
                "isMethod": is_method,
            })

            # Detect routes from decorators
            if node.decorators:
                for decorator in node.decorators.nodes:
                    call_path = get_call_path(decorator.func) if isinstance(decorator, Call) else get_call_path(decorator)
                    if call_path:
                        for method in ROUTE_METHODS:
                            if call_path.endswith(f".{method}"):
                                path_arg = decorator.args[0].value if (isinstance(decorator, Call) and decorator.args and hasattr(decorator.args[0], 'value')) else '/'
                                routes.append({
                                    "method": method.upper(),
                                    "path": path_arg,
                                    "file": file_path,
                                    "line": decorator.lineno,
                                    "handlerSymbol": func_name
                                })
                                break
        
        # Process I/O calls
        elif isinstance(node, Call):
            call_path = get_call_path(node.func)
            if call_path:
                # Direct calls like 'requests.get(...)'
                lib_name = call_path.split('.')[0]
                if lib_name in imported_io_libs:
                    kind = next((k for k, v in IO_LIBS.items() if lib_name in v), "http")
                    io_sites.append({
                        "kind": kind,
                        "lib": lib_name,
                        "file": file_path,
                        "line": node.lineno,
                    })
                # Also detect DB method calls like 'conn.execute()', 'db.query()', etc.
                elif isinstance(node.func, Attribute):
                    method_name = node.func.attrname
                    db_methods = ['execute', 'query', 'fetchone', 'fetchall', 'fetchmany', 'commit', 'rollback', 'connect']
                    if method_name in db_methods:
                        # Check if the object comes from a DB import
                        obj_name = get_call_path(node.func.expr) if hasattr(node.func, 'expr') else None
                        if obj_name:
                            # Check if it's likely a DB connection (conn, db, session, etc.)
                            db_patterns = ['conn', 'db', 'session', 'engine', 'connection']
                            if any(pattern in obj_name.lower() for pattern in db_patterns):
                                io_sites.append({
                                    "kind": "db",
                                    "lib": "db",
                                    "file": file_path,
                                    "line": node.lineno,
                                })
        
        # Recurse into children
        for child in node.get_children():
            process_node(child)

    process_node(ast)

    # Deduplicate IO sites by line number to avoid over-counting from recursion
    io_sites = [dict(t) for t in {tuple(d.items()) for d in io_sites}]


    return {
        "path": file_path,
        "language": "python",
        "imports": sorted(list(set(imports))),
        "functions": functions,
        "routes": routes,
        "ioSites": io_sites,
    }

if __name__ == "__main__":
    file_path = sys.argv[1]
    try:
        result = parse_python_file(file_path)
        print(json.dumps(result, indent=2))
    except Exception as e:
        print(json.dumps({"error": str(e), "file": file_path}, indent=2), file=sys.stderr)
        sys.exit(1)
