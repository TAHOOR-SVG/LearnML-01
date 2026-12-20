export const MAX_STDOUT_CHARS = 100_000;
export const MAX_STDERR_CHARS = 60_000;
export const MAX_FIGURES = 6;
export const MAX_DATAFRAMES = 4;
export const MAX_DF_PREVIEW_ROWS = 50;
export const MAX_DF_CSV_CHARS = 120_000;

/**
 * Python runner executed inside the isolated Pyodide Web Worker.
 * It preserves user state in `_LEARNML_NS` across cell executions until restart.
 * Zero mock outputs: everything captured comes from genuine Python execution.
 */
export const PYTHON_HARNESS_SOURCE = `
import ast
import base64
import io
import json
import sys
import traceback

if '_LEARNML_NS' not in globals():
    _LEARNML_NS = {'__name__': '__main__'}

def _learnml_reset_ns():
    global _LEARNML_NS
    _LEARNML_NS = {'__name__': '__main__'}
    if 'matplotlib.pyplot' in sys.modules:
        try:
            sys.modules['matplotlib.pyplot'].close('all')
        except Exception:
            pass

def _learnml_safe_cell(val):
    if val is None:
        return None
    if isinstance(val, bool):
        return bool(val)
    if isinstance(val, (int, float)):
        try:
            import math
            if math.isnan(val) or math.isinf(val):
                return str(val)
        except Exception:
            pass
        return val
    s = str(val)
    return s[:120] + '…' if len(s) > 120 else s

def _learnml_extract_df(obj, name):
    rows = []
    cols = [str(c) for c in obj.columns.tolist()]
    total_rows = int(obj.shape[0])
    total_cols = int(obj.shape[1])
    head = obj.head(${MAX_DF_PREVIEW_ROWS})
    for row in head.itertuples(index=False, name=None):
        rows.append([_learnml_safe_cell(v) for v in row])
    csv_str = ''
    try:
        csv_str = obj.to_csv(index=False)
        if len(csv_str) > ${MAX_DF_CSV_CHARS}:
            csv_str = csv_str[:${MAX_DF_CSV_CHARS}]
    except Exception:
        csv_str = ''
    return {
        'name': name,
        'columns': cols,
        'rows': rows,
        'totalRows': total_rows,
        'totalCols': total_cols,
        'truncated': total_rows > ${MAX_DF_PREVIEW_ROWS},
        'csv': csv_str,
    }

def _learnml_extract_lineno(tb_list):
    for frame in reversed(tb_list):
        if frame.filename == '<user_code>':
            return frame.lineno
    return None

def _learnml_run(source, tests_json='[]', capture_df=True):
    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    old_stdout, old_stderr = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = stdout_buf, stderr_buf

    plt = None
    if 'matplotlib' in sys.modules:
        try:
            sys.modules['matplotlib'].use('Agg')
        except Exception:
            pass
    if 'matplotlib.pyplot' in sys.modules:
        plt = sys.modules['matplotlib.pyplot']
        plt.close('all')

    # Ensure matplotlib defaults to non-interactive Agg before user imports pyplot
    import os
    os.environ.setdefault('MPLBACKEND', 'Agg')

    last_value = None
    error_info = None
    ok = True
    dataframes = []
    figures = []
    test_results = []

    try:
        parsed = ast.parse(source, filename='<user_code>', mode='exec')
        # If the final statement is a bare expression, capture its repr cleanly
        final_expr = None
        if parsed.body and isinstance(parsed.body[-1], ast.Expr):
            last_node = parsed.body.pop()
            final_expr = ast.Expression(last_node.value)
            ast.fix_missing_locations(final_expr)

        if parsed.body:
            exec(compile(parsed, '<user_code>', 'exec'), _LEARNML_NS)

        if final_expr is not None:
            val = eval(compile(final_expr, '<user_code>', 'eval'), _LEARNML_NS)
            if val is not None:
                # Check if it's a pandas DataFrame
                is_df = False
                if 'pandas' in sys.modules:
                    pd = sys.modules['pandas']
                    if isinstance(val, pd.DataFrame) and capture_df:
                        dataframes.append(_learnml_extract_df(val, 'Result DataFrame'))
                        is_df = True
                if not is_df:
                    last_value = repr(val)
                    if len(last_value) > 4000:
                        last_value = last_value[:4000] + '…'

        # Capture matplotlib figures created during execution
        if 'matplotlib.pyplot' in sys.modules:
            plt = sys.modules['matplotlib.pyplot']
            fig_nums = plt.get_fignums()
            for idx, num in enumerate(fig_nums[:${MAX_FIGURES}]):
                fig = plt.figure(num)
                buf = io.BytesIO()
                fig.savefig(buf, format='png', dpi=120, bbox_inches='tight', facecolor='white')
                buf.seek(0)
                w_in, h_in = fig.get_size_inches()
                figures.append({
                    'index': idx,
                    'mimeType': 'image/png',
                    'base64': base64.b64encode(buf.read()).decode('ascii'),
                    'width': int(w_in * 120),
                    'height': int(h_in * 120),
                })
            plt.close('all')

        # Run optional validation assertions for challenges / project steps
        tests = json.loads(tests_json or '[]')
        for t in tests:
            t_name = str(t.get('name', 'Check'))
            t_code = str(t.get('code', ''))
            t_hint = str(t.get('failureHint', 'Check your output and try again.'))
            try:
                exec(compile(t_code, '<challenge_test>', 'exec'), _LEARNML_NS)
                test_results.append({
                    'name': t_name,
                    'passed': True,
                    'message': 'Passed',
                })
            except AssertionError as ae:
                msg = str(ae).strip() or t_hint
                test_results.append({
                    'name': t_name,
                    'passed': False,
                    'message': msg,
                })
            except Exception as te:
                test_results.append({
                    'name': t_name,
                    'passed': False,
                    'message': f'{type(te).__name__}: {te}. {t_hint}',
                })

    except SyntaxError as se:
        ok = False
        tb_str = traceback.format_exc()
        error_info = {
            'type': type(se).__name__,
            'message': str(se.msg or se),
            'line': se.lineno,
            'traceback': tb_str[-12000:],
        }
    except BaseException as exc:
        ok = False
        tb = traceback.extract_tb(exc.__traceback__)
        tb_str = traceback.format_exc()
        error_info = {
            'type': type(exc).__name__,
            'message': str(exc),
            'line': _learnml_extract_lineno(tb),
            'traceback': tb_str[-12000:],
        }
    finally:
        sys.stdout, sys.stderr = old_stdout, old_stderr

    stdout_text = stdout_buf.getvalue()
    stderr_text = stderr_buf.getvalue()
    trunc_out = len(stdout_text) > ${MAX_STDOUT_CHARS}
    trunc_err = len(stderr_text) > ${MAX_STDERR_CHARS}
    if trunc_out:
        stdout_text = stdout_text[:${MAX_STDOUT_CHARS}] + '\\n… [Output truncated for browser safety]'
    if trunc_err:
        stderr_text = stderr_text[:${MAX_STDERR_CHARS}] + '\\n… [Error stream truncated]'

    return json.dumps({
        'ok': ok,
        'stdout': stdout_text,
        'stderr': stderr_text,
        'lastValue': last_value,
        'dataframes': dataframes[:${MAX_DATAFRAMES}],
        'figures': figures[:${MAX_FIGURES}],
        'error': error_info,
        'truncatedStdout': trunc_out,
        'truncatedStderr': trunc_err,
        'testResults': test_results if test_results else None,
    })
`;
