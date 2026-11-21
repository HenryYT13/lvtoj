export const ALL_LANGUAGES = [
  { id: 'c', label: 'C', monaco: 'c' },
  { id: 'cpp_themis', label: 'C++ (Themis)', monaco: 'cpp' },
  { id: 'cpp03', label: 'C++03', monaco: 'cpp' },
  { id: 'cpp11', label: 'C++11', monaco: 'cpp' },
  { id: 'cpp14', label: 'C++14', monaco: 'cpp' },
  { id: 'cpp17', label: 'C++17', monaco: 'cpp' },
  { id: 'cpp20', label: 'C++20', monaco: 'cpp' },
  { id: 'c11', label: 'C11', monaco: 'c' },
  { id: 'go', label: 'Go', monaco: 'go' },
  { id: 'java25', label: 'Java 25', monaco: 'java' },
  { id: 'java8', label: 'Java 8', monaco: 'java' },
  { id: 'kotlin', label: 'Kotlin', monaco: 'kotlin' },
  { id: 'output_only', label: 'Output Only', monaco: 'plaintext' },
  { id: 'pascal', label: 'Pascal', monaco: 'pascal' },
  { id: 'pascal_themis', label: 'Pascal (Themis)', monaco: 'pascal' },
  { id: 'pypy2', label: 'PyPy 2', monaco: 'python' },
  { id: 'pypy3', label: 'PyPy 3', monaco: 'python' },
  { id: 'python2', label: 'Python 2', monaco: 'python' },
  { id: 'python3', label: 'Python 3', monaco: 'python' },
  { id: 'rust', label: 'Rust', monaco: 'rust' },
  { id: 'scratch', label: 'Scratch', monaco: 'json' },
  { id: 'text', label: 'TEXT', monaco: 'plaintext' },
];

export const LANG_LABEL = Object.fromEntries(ALL_LANGUAGES.map((l) => [l.id, l.label]));
export const LANG_MONACO = Object.fromEntries(ALL_LANGUAGES.map((l) => [l.id, l.monaco]));

const cTemplate = (io) => {
  const slug = io ? io.trim().toUpperCase() : '';
  return `#include <stdio.h>

int main(void) {
${slug ? `    freopen("${slug}.INP", "r", stdin);\n    freopen("${slug}.OUT", "w", stdout);\n` : ''}    long long a, b;
    if (scanf("%lld %lld", &a, &b) == 2) {
        printf("%lld\\n", a + b);
    }
    return 0;
}
`;
};

const cppTemplate = (io) => {
  const slug = io ? io.trim().toUpperCase() : '';
  return `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
${slug ? `    freopen("${slug}.INP", "r", stdin);\n    freopen("${slug}.OUT", "w", stdout);\n` : ''}    long long a, b;
    cin >> a >> b;
    cout << a + b << "\\n";
    return 0;
}
`;
};

const py3Template = (io) => {
  const slug = io ? io.trim().toUpperCase() : '';
  return slug
    ? `with open("${slug}.INP") as f:\n    data = f.read().split()\n\nresult = sum(map(int, data))\n\nwith open("${slug}.OUT", "w") as f:\n    f.write(str(result) + "\\n")\n`
    : `import sys\ninput = sys.stdin.readline\n\na, b = map(int, input().split())\nprint(a + b)\n`;
};

const py2Template = (io) => {
  const slug = io ? io.trim().toUpperCase() : '';
  return slug
    ? `with open("${slug}.INP") as f:\n    data = f.read().split()\n\nresult = sum(map(int, data))\n\nwith open("${slug}.OUT", "w") as f:\n    f.write(str(result) + "\\n")\n`
    : `import sys\n\na, b = map(int, sys.stdin.readline().split())\nprint a + b\n`;
};

const pasTemplate = (io, tpMode = false) => {
  const slug = io ? io.trim().toUpperCase() : '';
  return `program Solution;
${tpMode ? '{$MODE TP}\n' : ''}var
  a, b: Int64;
begin
${slug ? `  Assign(Input, '${slug}.INP'); Reset(Input);\n  Assign(Output, '${slug}.OUT'); Rewrite(Output);\n` : ''}  ReadLn(a, b);
  WriteLn(a + b);
${slug ? '  Close(Input); Close(Output);\n' : ''}end.
`;
};

const javaTemplate = () => `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (sc.hasNextLong()) {
            long a = sc.nextLong();
            long b = sc.nextLong();
            System.out.println(a + b);
        }
    }
}
`;

const goTemplate = () => `package main

import "fmt"

func main() {
\tvar a, b int64
\tif _, err := fmt.Scan(&a, &b); err == nil {
\t\tfmt.Println(a + b)
\t}
}
`;

const ktTemplate = () => `import java.util.Scanner

fun main() {
    val sc = Scanner(System.` + '`in`' + `)
    if (sc.hasNextLong()) {
        val a = sc.nextLong()
        val b = sc.nextLong()
        println(a + b)
    }
}
`;

const rsTemplate = () => `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let nums: Vec<i64> = input
        .split_whitespace()
        .filter_map(|s| s.parse().ok())
        .collect();
    if nums.len() >= 2 {
        println!("{}", nums[0] + nums[1]);
    }
}
`;

export function getTemplate(langId, ioFilename) {
  switch (langId) {
    case 'c':
    case 'c11':
      return cTemplate(ioFilename);
    case 'cpp_themis':
    case 'cpp03':
    case 'cpp11':
    case 'cpp14':
    case 'cpp17':
    case 'cpp20':
      return cppTemplate(ioFilename);
    case 'python2':
    case 'pypy2':
      return py2Template(ioFilename);
    case 'python3':
    case 'pypy3':
      return py3Template(ioFilename);
    case 'pascal':
      return pasTemplate(ioFilename, false);
    case 'pascal_themis':
      return pasTemplate(ioFilename, true);
    case 'java8':
    case 'java25':
      return javaTemplate();
    case 'go':
      return goTemplate();
    case 'kotlin':
      return ktTemplate();
    case 'rust':
      return rsTemplate();
    case 'output_only':
      return '';
    case 'text':
      return '';
    case 'scratch':
      return '{}';
    default:
      return '';
  }
}
