cmake_minimum_required(VERSION 3.24)
project(re2_wasm LANGUAGES CXX)

if(NOT EMSCRIPTEN)
  message(FATAL_ERROR "Configure with emcmake cmake --preset wasm")
endif()

include(FetchContent)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(ABSL_PROPAGATE_CXX_STD ON)
set(ABSL_ENABLE_INSTALL OFF)
set(RE2_INSTALL OFF)
set(RE2_BUILD_TESTING OFF)

FetchContent_Declare(absl
  GIT_REPOSITORY https://github.com/abseil/abseil-cpp.git
  GIT_TAG 20260817.0
  GIT_SHALLOW TRUE
  OVERRIDE_FIND_PACKAGE
)
FetchContent_Declare(re2
  GIT_REPOSITORY https://github.com/google/re2.git
  GIT_TAG 2026-12-08
  GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(absl re2)

set(package_wasm_dir "${CMAKE_CURRENT_SOURCE_DIR}/build/wasm")
configure_file("${absl_SOURCE_DIR}/LICENSE" "${package_wasm_dir}/LICENSE-Abseil" COPYONLY)
configure_file("${re2_SOURCE_DIR}/LICENSE" "${package_wasm_dir}/LICENSE-RE2" COPYONLY)

add_executable(re2_wasm wrap/re2_wrap.cc)
target_link_libraries(re2_wasm PRIVATE re2::re2)
target_link_options(re2_wasm PRIVATE
  --no-entry
  -sMODULARIZE=1
  -sEXPORT_ES6=1
  -sENVIRONMENT=web,worker
  # Embed the payload so the same loader works over HTTP and from node_modules.
  -sSINGLE_FILE=1
  -sSINGLE_FILE_BINARY_ENCODE=0
  -sALLOW_MEMORY_GROWTH=1
  -sFILESYSTEM=0
  "-sEXPORTED_FUNCTIONS=_malloc,_free,_re2_compile,_re2_delete,_re2_error,_re2_group_count,_re2_group_name,_re2_test,_re2_match"
  "-sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAP32,UTF8ToString"
)
set_target_properties(re2_wasm PROPERTIES
  OUTPUT_NAME re2
  SUFFIX .mjs
  RUNTIME_OUTPUT_DIRECTORY "${package_wasm_dir}"
)

find_program(NODE_EXECUTABLE node REQUIRED NO_CMAKE_FIND_ROOT_PATH)
set(export_wasm "${CMAKE_CURRENT_SOURCE_DIR}/scripts/export-wasm.mjs")
set_property(TARGET re2_wasm APPEND PROPERTY LINK_DEPENDS "${export_wasm}")
add_custom_command(TARGET re2_wasm POST_BUILD
  BYPRODUCTS "${package_wasm_dir}/re2.wasm"
  COMMAND "${NODE_EXECUTABLE}" "${export_wasm}"
    "$<TARGET_FILE:re2_wasm>" "${package_wasm_dir}/re2.wasm"
  VERBATIM
)
