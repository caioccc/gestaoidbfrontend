import React from 'react';
import { Table, type TableProps } from '@mantine/core';

function ListTableBase({ children, ...props }: TableProps) {
  return (
    <Table
      striped
      highlightOnHover
      verticalSpacing="sm"
      horizontalSpacing="md"
      {...props}
    >
      {children}
    </Table>
  );
}

const ListTable = Object.assign(ListTableBase, Table);

export default ListTable;
