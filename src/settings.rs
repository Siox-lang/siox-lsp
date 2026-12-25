//! What the project tool tells the server: the compiled libraries of each package.

use crate::text::{self, Result};
use serde_json::Value;
use siox::compiler::{CompileRequest, Extern};
use std::path::{Path, PathBuf};

/// A package: how the documents below its directory are compiled.
#[derive(Clone, Default)]
struct Package {
    directory: PathBuf,
    libraries: Vec<Extern>,
    library_directories: Vec<PathBuf>,
    cfg: Vec<String>,
}

#[derive(Default)]
pub struct Settings {
    packages: Vec<Package>,
}

fn list<'a>(value: &'a Value, key: &str) -> Result<impl Iterator<Item = &'a Value>> {
    match &value[key] {
        Value::Null => Ok([].iter()),
        Value::Array(items) => Ok(items.iter()),
        _ => Err(format!("`{key}` is not a list")),
    }
}

fn texts(value: &Value, key: &str) -> Result<Vec<String>> {
    list(value, key)?
        .map(|item| item.as_str().map(str::to_string))
        .collect::<Option<_>>()
        .ok_or_else(|| format!("`{key}` is not a list of strings"))
}

/// The server's own directory is not the package's, so a path must be whole.
fn absolute(path: &str) -> Result<PathBuf> {
    let path = PathBuf::from(path);
    path.is_absolute()
        .then_some(path.clone())
        .ok_or_else(|| format!("`{}` is not an absolute path", path.display()))
}

impl Package {
    fn new(value: &Value) -> Result<Self> {
        let libraries = list(value, "libraries")?
            .map(|library| {
                Ok(Extern {
                    name: text::string(library, "name")?.into(),
                    path: absolute(text::string(library, "path")?)?,
                })
            })
            .collect::<Result<_>>()?;
        let directories = texts(value, "libraryDirectories")?;
        Ok(Self {
            directory: absolute(text::string(value, "directory")?)?,
            libraries,
            library_directories: (directories.iter().map(|path| absolute(path)))
                .collect::<Result<_>>()?,
            cfg: texts(value, "cfg")?,
        })
    }
}

impl Settings {
    /// From the client's options; `None` if they say nothing about packages.
    pub fn new(options: &Value) -> Result<Option<Self>> {
        if options["packages"].is_null() {
            return Ok(None);
        }
        let packages = list(options, "packages")?
            .map(Package::new)
            .collect::<Result<_>>()?;
        Ok(Some(Self { packages }))
    }

    /// `request` as the package of `document` is compiled: the innermost one it is in.
    pub fn apply(&self, document: &Path, request: CompileRequest) -> CompileRequest {
        let package = (self.packages.iter())
            .filter(|package| document.starts_with(&package.directory))
            .max_by_key(|package| package.directory.components().count());
        let Some(package) = package.cloned() else {
            return request;
        };
        request
            .with_libraries(package.libraries, package.library_directories)
            .with_cfg(package.cfg)
    }
}
